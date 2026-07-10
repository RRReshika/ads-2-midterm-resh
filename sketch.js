let PCSymbolTable = {};
let PCHistoryList = [];
let PCAnimationSpeed = 600;
let PCOperationPause = 400;
let PCErrorHint = "Please refer to the How to Use instructions.";

// Store values between runs so earlier assignments don't disappear.

// Main input runner that handles the whole expression flow.
async function PCDisplayInput() {
  let PCInput = document.getElementById("input").value;

  if (PCInput.trim() === "") {
    document.getElementById("output").value = PCFormatError("Please enter a valid expression");
    return;
  }

  let PCLines = PCInput
    .split("\n")
    .map(PCLine => PCLine.trim())
    .filter(PCLine => PCLine !== "");

  let PCAllOutputs = [];

  for (let PCLine of PCLines) {
    let PCTraceList = [];
    let PCTokens = PCTokenizeInput(PCLine);
    let PCFinalStack = await PCAnimateExpression(PCTokens, PCTraceList);

    if (typeof PCFinalStack === "string") {
      document.getElementById("output").value = PCFinalStack;
      return;
    }

    let PCLineOutput = JSON.stringify([...PCFinalStack].reverse());
    PCAllOutputs.push(PCLineOutput);
    PCHistoryList.push("> " + PCLine + "\n" + PCLineOutput);
    PCDisplayHistory();
  }

  document.getElementById("output").value = PCAllOutputs.join("\n");
  PCDisplaySymbolTable();
}

// Split by spaces for postfix tokens because each bit needs to be separate.
function PCTokenizeInput(PCInput) {
  let PCTrimmedInput = PCInput.trim();

  if (
    !/\s/.test(PCTrimmedInput) &&
    /[+\-*/=^]/.test(PCTrimmedInput) &&
    !/^(?:\d+(?:\.\d+)?|[A-Z]|pi|sqrt|sin|cos|tan|log|ln)$/i.test(PCTrimmedInput)
  ) {
    return ["__INVALID_POSTFIX__"];
  }

  return PCTrimmedInput.split(/\s+/);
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
      return "Undefined variable";
    }

    return PCSymbolTable[PCItem];
  }

  return "Invalid token";
}

// Round floating-point results so scientific mode shows stable values.
function PCNormalizeNumber(PCValue) {
  if (typeof PCValue !== "number" || !Number.isFinite(PCValue)) {
    return PCValue;
  }

  return Number(PCValue.toFixed(5));
}

function PCFormatError(PCMessage) {
  return PCMessage + "\n" + PCErrorHint;
}

// Main postfix evaluation loop where the stack logic happens.
async function PCAnimateExpression(PCTokens, PCTraceList) {
  let PCStack = [];
  let PCHadAssignment = false;

  for (let PCToken of PCTokens) {
    if (PCToken.toLowerCase() === "pi") {
      let PCValue = PCNormalizeNumber(Math.PI);
      PCStack.push(PCValue);
      PCTraceList.push("Read pi → PUSH " + PCValue);
      PCUpdateTrace(PCTraceList);
      PCDisplayStackVisual(PCStack, "push");
      await PCSleep(PCAnimationSpeed);
    }

    else if (
      PCToken === "sqrt" ||
      PCToken === "sin" ||
      PCToken === "cos" ||
      PCToken === "tan" ||
      PCToken === "log" ||
      PCToken === "ln"
    ) {
      if (PCStack.length < 1) {
        return PCShowError("Not enough numbers", PCTraceList);
      }

      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(PCAnimationSpeed);
      let PCOperandToken = PCStack.pop();
      let PCOperandValue = PCGetValue(PCOperandToken);

      if (typeof PCOperandValue === "string") {
        return PCShowError(PCOperandValue, PCTraceList);
      }

      let PCResult;

      if (PCToken === "sqrt") {
        if (PCOperandValue < 0) {
          return PCShowError("Cannot square root a negative number", PCTraceList);
        }

        PCResult = Math.sqrt(PCOperandValue);
      }
      else if (PCToken === "sin") {
        PCResult = Math.sin(PCOperandValue * Math.PI / 180);
      }
      else if (PCToken === "cos") {
        PCResult = Math.cos(PCOperandValue * Math.PI / 180);
      }
      else if (PCToken === "tan") {
        PCResult = Math.tan(PCOperandValue * Math.PI / 180);
      }
      else if (PCToken === "log") {
        if (PCOperandValue <= 0) {
          return PCShowError("Log value must be greater than zero", PCTraceList);
        }

        PCResult = Math.log10(PCOperandValue);
      }
      else if (PCToken === "ln") {
        if (PCOperandValue <= 0) {
          return PCShowError("Natural log value must be greater than zero", PCTraceList);
        }

        PCResult = Math.log(PCOperandValue);
      }

      PCResult = PCNormalizeNumber(PCResult);
      PCStack.push(PCResult);
      PCTraceList.push("Read " + PCToken + " → POP " + PCOperandValue + " → PUSH " + PCResult);
      PCUpdateTrace(PCTraceList);
      PCDisplayStackVisual(PCStack, "push", [PCOperandValue], PCToken + " " + PCOperandValue);
      await PCSleep(PCOperationPause);
    }

    else if (PCToken === "^") {
      if (PCStack.length < 2) {
        return PCShowError("Not enough numbers", PCTraceList);
      }

      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(PCAnimationSpeed);
      let PCRightToken = PCStack.pop();

      PCDisplayStackVisual(PCStack);
      await PCSleep(PCAnimationSpeed);

      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(PCAnimationSpeed);
      let PCLeftToken = PCStack.pop();

      let PCRightValue = PCGetValue(PCRightToken);
      let PCLeftValue = PCGetValue(PCLeftToken);

      if (typeof PCLeftValue === "string") {
        return PCShowError(PCLeftValue, PCTraceList);
      }

      if (typeof PCRightValue === "string") {
        return PCShowError(PCRightValue, PCTraceList);
      }

      let PCResult = PCNormalizeNumber(Math.pow(PCLeftValue, PCRightValue));
      PCStack.push(PCResult);
      PCTraceList.push(
        "Read ^ → POP " + PCRightValue + ", POP " + PCLeftValue + " → calculate " +
        PCLeftValue + " ^ " + PCRightValue + " = " + PCResult + " → PUSH " + PCResult
      );
      PCUpdateTrace(PCTraceList);
      PCDisplayStackVisual(PCStack, "push", [PCRightValue, PCLeftValue], PCLeftValue + " ^ " + PCRightValue);
      await PCSleep(PCOperationPause);
    }

    else if (!isNaN(PCToken)) {
      PCStack.push(Number(PCToken));
      PCTraceList.push("Read " + PCToken + " → PUSH number");
      PCUpdateTrace(PCTraceList);
      PCDisplayStackVisual(PCStack, "push");
      await PCSleep(PCAnimationSpeed);
    }

    else if (PCIsVariable(PCToken)) {
      PCStack.push(PCToken);
      PCTraceList.push("Read " + PCToken + " → PUSH variable");
      PCUpdateTrace(PCTraceList);
      PCDisplayStackVisual(PCStack, "push");
      await PCSleep(PCAnimationSpeed);
    }

    else if (PCToken === "=") {
      if (PCStack.length < 2) {
        return PCShowError("Invalid postfix expression", PCTraceList);
      }

      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(300);
      let PCValueToken = PCStack.pop();

      PCDisplayStackVisual(PCStack);
      await PCSleep(250);

      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(300);
      let PCVariableName = PCStack.pop();

      if (!PCIsVariable(PCVariableName)) {
        return PCShowError("Left side must be variable A-Z", PCTraceList);
      }

      let PCValue = PCGetValue(PCValueToken);

      if (typeof PCValue === "string") {
        return PCShowError(PCValue, PCTraceList);
      }

      PCSymbolTable[PCVariableName] = PCValue;
      PCHadAssignment = true;

      PCTraceList.push("Read = → ASSIGN " + PCVariableName + " = " + PCValue);
      PCUpdateTrace(PCTraceList);
      PCDisplaySymbolTable();

      PCDisplayStackVisual(PCStack);
      await PCSleep(PCAnimationSpeed);
    }

    else if (PCToken === "+" || PCToken === "-" || PCToken === "*" || PCToken === "/") {
      if (PCStack.length < 2) {
        return PCShowError("Not enough numbers", PCTraceList);
      }

      PCTraceList.push(
        "Before " + PCToken + " → stack has TOP " +
        PCStack[PCStack.length - 1] + " and below it " + PCStack[PCStack.length - 2]
      );
      PCUpdateTrace(PCTraceList);
      PCDisplayStackVisual(PCStack, "hold");
      await PCSleep(PCOperationPause);

      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(PCAnimationSpeed);
      let PCRightToken = PCStack.pop();

      PCDisplayStackVisual(PCStack);
      await PCSleep(PCAnimationSpeed);

      PCDisplayStackVisual(PCStack, "pop");
      await PCSleep(PCAnimationSpeed);
      let PCLeftToken = PCStack.pop();

      let PCRightOperand = PCGetValue(PCRightToken);
      let PCLeftOperand = PCGetValue(PCLeftToken);

      if (typeof PCLeftOperand === "string") {
        return PCShowError(PCLeftOperand, PCTraceList);
      }

      if (typeof PCRightOperand === "string") {
        return PCShowError(PCRightOperand, PCTraceList);
      }

      let PCResult;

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
          return PCShowError("Cannot divide by zero", PCTraceList);
        }

        PCResult = PCLeftOperand / PCRightOperand;
      }

      PCResult = PCNormalizeNumber(PCResult);
      PCStack.push(PCResult);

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
      if (PCToken === "__INVALID_POSTFIX__") {
        return PCShowError("Invalid postfix expression", PCTraceList);
      }

      return PCShowError("Invalid token", PCTraceList);
    }
  }

  if (PCStack.length === 0 && PCHadAssignment) {
    return [];
  }

  if (PCStack.length !== 1) {
    return PCShowError("Invalid postfix expression", PCTraceList);
  }

  let PCFinalValue = PCGetValue(PCStack[0]);

  if (typeof PCFinalValue === "string") {
    return PCShowError(PCFinalValue, PCTraceList);
  }

  return [PCNormalizeNumber(PCFinalValue)];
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
  let PCFormattedMessage = PCFormatError(PCMessage);
  PCTraceList.push(PCFormattedMessage);
  PCUpdateTrace(PCTraceList);
  return PCFormattedMessage;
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

function PCToggleScientificMode() {
  let checkbox = document.getElementById("scientificMode");
  let panel = document.getElementById("scientificPanel");

  if (checkbox.checked) {
    panel.classList.remove("hidden");
  } else {
    panel.classList.add("hidden");
  }
}

// This makes sure the correct mode shows when the page first loads
window.addEventListener("DOMContentLoaded", PCToggleScientificMode);