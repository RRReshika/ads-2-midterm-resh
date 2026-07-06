let PCSymbolTable = {};
let PCHistoryList = [];
let PCAnimationSpeed = 600;
let PCOperationPause = 400;

// Store values between runs so earlier assignments don't disappear.

// Main input runner that handles the whole expression flow.
async function PCDisplayInput() {
  let PCInput = document.getElementById("input").value;

  // Don't run empty input because it would just spam an error.
  if (PCInput.trim() === "") {
    alert("Please enter a valid expression");
    return;
  }

  // Split one line at a time so the trace stays easy to follow.
  let PCLines = PCInput
    .split("\n")
    .map(PCLine => PCLine.trim())
    .filter(PCLine => PCLine !== "");

  let PCAllOutputs = [];

  // Run each line separately
  for (let PCLine of PCLines) {
    let PCTraceList = [];
    let PCTokens = PCTokenizeInput(PCLine);
    let PCFinalStack = await PCAnimateExpression(PCTokens, PCTraceList);

    // Save the final stack output because this is what shows in the answer box.
    PCAllOutputs.push(JSON.stringify([...PCFinalStack].reverse()));
    // Keep a full history entry so we can check what was typed.
    PCHistoryList.push("> " + PCLine + "\n" + JSON.stringify([...PCFinalStack].reverse()));

    document.getElementById("output").value = PCAllOutputs.join("\n");
    PCDisplayHistory();
  }

  // Refresh table after the run so assignments show up straight away.
  PCDisplaySymbolTable();
}

// Split by spaces for postfix tokens because each bit needs to be separate.
function PCTokenizeInput(PCInput) {
  return PCInput.trim().split(/\s+/);
}

// Variables are just A-Z and that keeps checking simple.
function PCIsVariable(PCToken) {
  return /^[A-Z]$/.test(PCToken);
}

// Get the real value from a stack item, with numbers staying as they are.
function PCGetValue(PCItem) {
  if (typeof PCItem === "number") {
    return PCItem;
  }

  if (PCIsVariable(PCItem)) {
    if (PCSymbolTable[PCItem] === undefined) {
      return "Error: Undefined variable " + PCItem;
    }

    return PCSymbolTable[PCItem];
  }

  return "Error: Invalid value " + PCItem;
}

// Main postfix evaluation loop where the stack logic happens.
async function PCAnimateExpression(PCTokens, PCTraceList) {
  let PCStack = [];
  let PCHadAssignment = false;

  for (let PCToken of PCTokens) {

    // Numbers go straight on the stack with no extra work.
    if (!isNaN(PCToken)) {
      PCStack.push(Number(PCToken));
      PCTraceList.push("Read " + PCToken + " → PUSH number");
      PCUpdateTrace(PCTraceList);
      PCDisplayStackVisual(PCStack, "push");
      await PCSleep(PCAnimationSpeed);
    }

    // Variables stay as labels for now and get resolved later.
    else if (PCIsVariable(PCToken)) {
      PCStack.push(PCToken);
      PCTraceList.push("Read " + PCToken + " → PUSH variable");
      PCUpdateTrace(PCTraceList);
      PCDisplayStackVisual(PCStack, "push");
      await PCSleep(PCAnimationSpeed);
    }

    // Assignment needs value first then variable, same as postfix order.
    else if (PCToken === "=") {
      // Need both parts before assign or there's nothing to save.
      if (PCStack.length < 2) {
        return PCShowError("Error: Invalid assignment", PCTraceList);
      }

      // Pop value first because that's the last thing typed.
      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(300);
      let PCValueToken = PCStack.pop();

      // Then pop variable name, which should be the left side.
      PCDisplayStackVisual(PCStack);
      await PCSleep(250);

      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(300);
      let PCVariableName = PCStack.pop();

      // Left side has to be A-Z because that's our only variable format.
      if (!PCIsVariable(PCVariableName)) {
        return PCShowError("Error: Left side must be variable A-Z", PCTraceList);
      }

      // Resolve the value before saving because it could be a number or variable.
      let PCValue = PCGetValue(PCValueToken);

      if (typeof PCValue === "string" && PCValue.startsWith("Error")) {
        return PCShowError(PCValue, PCTraceList);
      }

      // Save into the symbol table so later lines can use it.
      PCSymbolTable[PCVariableName] = PCValue;
      PCHadAssignment = true;

      // Show the assignment in trace so each step is easy to check.
      PCTraceList.push("Read = → ASSIGN " + PCVariableName + " = " + PCValue);
      PCUpdateTrace(PCTraceList);
      PCDisplaySymbolTable();

      PCDisplayStackVisual(PCStack);
      await PCSleep(PCAnimationSpeed);
    }

    // Operators always use two stack values, so check stack size first.
    else if (PCToken === "+" || PCToken === "-" || PCToken === "*" || PCToken === "/") {
      // Need left and right operands because less than that can't calculate.
      if (PCStack.length < 2) {
        return PCShowError("Error: Not enough numbers", PCTraceList);
      }

      // Show what we are about to use so trace matches animation.
      PCTraceList.push(
        "Before " + PCToken + " → stack has TOP " +
        PCStack[PCStack.length - 1] + " and below it " + PCStack[PCStack.length - 2]
      );
      PCUpdateTrace(PCTraceList);
      PCDisplayStackVisual(PCStack, "hold");
      await PCSleep(PCOperationPause);

      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(PCAnimationSpeed);
      let PCBToken = PCStack.pop();

      PCDisplayStackVisual(PCStack);
      await PCSleep(PCAnimationSpeed);

      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(PCAnimationSpeed);
      let PCAToken = PCStack.pop();

      // Convert labels into real numbers or the maths won't work.
      let PCRightOperand = PCGetValue(PCBToken);
      let PCLeftOperand = PCGetValue(PCAToken);

      if (typeof PCLeftOperand === "string" && PCLeftOperand.startsWith("Error")) {
        return PCShowError(PCLeftOperand, PCTraceList);
      }

      if (typeof PCRightOperand === "string" && PCRightOperand.startsWith("Error")) {
        return PCShowError(PCRightOperand, PCTraceList);
      }

      let PCResult;

      // Work out the final answer with a separate case per operator.
      if (PCToken === "+") {
        PCResult = PCLeftOperand + PCRightOperand;
      } 
      else if (PCToken === "-") {
        PCResult = PCLeftOperand - PCRightOperand;
      } 
      else if (PCToken === "*") {
        PCResult = PCLeftOperand * PCRightOperand;
      } 
      else if (PCToken === "/") {
        if (PCRightOperand === 0) {
          return PCShowError("Error: Cannot divide by zero", PCTraceList);
        }

        PCResult = PCLeftOperand / PCRightOperand;
      }

      // Put the answer back on stack so postfix evaluation can continue.
      PCStack.push(PCResult);

      // Record the full calculation for the trace box and debugging.
      PCTraceList.push(
        "Read " + PCToken +
        " → POP " + PCRightOperand +
        ", POP " + PCLeftOperand +
        " → calculate " + PCLeftOperand + " " + PCToken + " " + PCRightOperand +
        " = " + PCResult +
        " → PUSH " + PCResult
      );

      PCUpdateTrace(PCTraceList);

      PCDisplayStackVisual(PCStack, "push", [PCRightOperand, PCLeftOperand], PCLeftOperand + " " + PCToken + " " + PCRightOperand);
      await PCSleep(PCOperationPause);
    }

    else {
      return PCShowError("Error: Invalid token " + PCToken, PCTraceList);
    }
  }

  // Assignment-only lines are valid with an empty stack.
  if (PCStack.length === 0 && PCHadAssignment) {
    return [];
  }

  // A valid postfix expression should end with one final value.
  if (PCStack.length !== 1) {
    return PCShowError("Error: Invalid postfix expression", PCTraceList);
  }

  // Resolve final variable token before returning the result.
  let PCFinalValue = PCGetValue(PCStack[0]);

  if (typeof PCFinalValue === "string" && PCFinalValue.startsWith("Error")) {
    return PCShowError(PCFinalValue, PCTraceList);
  }

  return [PCFinalValue];
}

// Draw stack from top to bottom with newest item at the top.
function PCDisplayStackVisual(PCStack, PCAction, PCUsedOperands = [], PCCalculationText = "") {
  let PCVisualBox = document.getElementById("stackVisual");
  PCVisualBox.innerHTML = "";

  // Empty stack gets a simple message so the box doesn't look blank.
  if (PCStack.length === 0 && PCUsedOperands.length === 0) {
    PCVisualBox.innerHTML = "<p class='empty-stack'>Stack is empty</p>";
    return;
  }

  // Reverse stack so TOP is shown first because it reads better.
  if (PCStack.length > 0) {
    let PCDisplayStack = [...PCStack].reverse();

    for (let PCIndex = 0; PCIndex < PCDisplayStack.length; PCIndex++) {
      let PCBlock = document.createElement("div");

      PCBlock.className = "stack-block";

      // Highlight the newest top item so pushes and pops stand out.
      if (PCIndex === 0) {
        PCBlock.classList.add("stack-top");

        if (PCAction === "push") {
          PCBlock.classList.add("stack-new");
        }

        if (PCAction === "pop") {
          PCBlock.classList.add("stack-pop");
        }

        PCBlock.innerText = "TOP\n" + PCDisplayStack[PCIndex];
      } else {
        PCBlock.innerText = PCDisplayStack[PCIndex];
      }

      PCVisualBox.appendChild(PCBlock);
    }
  }

  if (PCUsedOperands.length > 0) {
    let PCUsedBox = document.createElement("div");
    PCUsedBox.className = "used-operands";

    let PCUsedTitle = document.createElement("p");
    PCUsedTitle.className = "used-title";
    PCUsedTitle.innerText = "Used / Popped: " + PCCalculationText;

    PCUsedBox.appendChild(PCUsedTitle);

    // Show popped values as small chips so layout stays compact.
    for (let PCValue of PCUsedOperands) {
      let PCUsedBlock = document.createElement("div");

      // Small chip is easier to read here because big blocks looked messy.
      PCUsedBlock.className = "used-chip";
      PCUsedBlock.innerText = PCValue;

      PCUsedBox.appendChild(PCUsedBlock);
    }

    PCVisualBox.appendChild(PCUsedBox);
  }
}

// Keep trace box scrolled to bottom so the latest step stays visible.
function PCUpdateTrace(PCTraceList) {
  let PCTraceBox = document.getElementById("traceOutput");

  if (PCTraceBox) {
    PCTraceBox.value = PCTraceList.join("\n");
    PCTraceBox.scrollTop = PCTraceBox.scrollHeight;
  }
}

// Push errors into trace too so they don't get lost.
function PCShowError(PCMessage, PCTraceList) {
  PCTraceList.push(PCMessage);
  PCUpdateTrace(PCTraceList);
  return [PCMessage];
}

// Rebuild symbol table text by printing saved variables again.
function PCDisplaySymbolTable() {
  let PCTableText = "";

  // Print each saved variable and keep one line per entry.
  for (let PCVariable in PCSymbolTable) {
    PCTableText += PCVariable + " = " + PCSymbolTable[PCVariable] + "\n";
  }

  document.getElementById("symbolTableOutput").value = PCTableText;
}

// History keeps each full run so it's easy to look back.
function PCDisplayHistory() {
  let PCHistoryText = "";

  // Add a blank line between runs so entries don't blend together.
  for (let PCItem of PCHistoryList) {
    PCHistoryText += PCItem + "\n\n";
  }

  document.getElementById("historyOutput").value = PCHistoryText;
}

// Clear everything back to empty and reset whole calculator state.
function PCClearAll() {
  PCSymbolTable = {};
  PCHistoryList = [];

  document.getElementById("input").value = "";
  document.getElementById("output").value = "";
  document.getElementById("symbolTableOutput").value = "";
  document.getElementById("historyOutput").value = "";

  if (document.getElementById("traceOutput")) {
    document.getElementById("traceOutput").value = "";
  }

  document.getElementById("stackVisual").innerHTML = "";
}

// Clear just the input area while other panels stay as they are.
function PCClearInput() {
  document.getElementById("input").value = "";

  // Show stack reset message so user gets feedback straight away.
  let PCVisualBox = document.getElementById("stackVisual");
  PCVisualBox.innerHTML = "<p class='empty-stack'>Stack cleared</p>";
}

// Add token with spaces around it to keep postfix format.
function PCAddToken(PCToken) {
  let PCInputBox = document.getElementById("input");

  if (PCInputBox.value.trim() === "") {
    PCInputBox.value = PCToken;
  } else {
    PCInputBox.value += " " + PCToken;
  }
}

// Remove the last typed token, handy when input gets messed up.
function PCDeleteLast() {
  let PCInputBox = document.getElementById("input");

  // Nothing to delete so we can stop here.
  if (PCInputBox.value.trim() === "") {
    return;
  }

  // Split token list first, then drop the last part.
  let PCTokens = PCInputBox.value.trim().split(/\s+/);
  PCTokens.pop();

  PCInputBox.value = PCTokens.join(" ");
}

// Tiny pause so animation shows, otherwise it looks too fast.
function PCSleep(PCMilliseconds) {
  return new Promise(PCResolve => setTimeout(PCResolve, PCMilliseconds));
}