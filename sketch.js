let symbolTable = {};
let historyList = [];
let animationSpeed = 600;
let operationPause = 400;

async function displayInput() {
  let input = document.getElementById("input").value;

  if (input.trim() === "") {
    alert("Please enter a valid expression");
    return;
  }

  let lines = input
    .split("\n")
    .map(line => line.trim())
    .filter(line => line !== "");

  let allOutputs = [];
  let traceList = [];

  for (let line of lines) {
    let tokens = tokenizeInput(line);
    let finalStack = await animateExpression(tokens, traceList);

    allOutputs.push(JSON.stringify([...finalStack].reverse()));
    historyList.push("> " + line + "\n" + JSON.stringify([...finalStack].reverse()));

    document.getElementById("output").value = allOutputs.join("\n");
    displayHistory();
  }

  displaySymbolTable();
}

function tokenizeInput(input) {
  return input.trim().split(/\s+/);
}

function isVariable(token) {
  return /^[A-Z]$/.test(token);
}

function getValue(item) {
  if (typeof item === "number") {
    return item;
  }

  if (isVariable(item)) {
    if (symbolTable[item] === undefined) {
      return "Error: Undefined variable " + item;
    }

    return symbolTable[item];
  }

  return "Error: Invalid value " + item;
}

async function animateExpression(tokens, traceList) {
  let stack = [];

  for (let token of tokens) {

    if (!isNaN(token)) {
      stack.push(Number(token));
      traceList.push("Read " + token + " → PUSH number");
      updateTrace(traceList);
      displayStackVisual(stack, "push");
      await sleep(animationSpeed);
    }

    else if (isVariable(token)) {
      stack.push(token);
      traceList.push("Read " + token + " → PUSH variable");
      updateTrace(traceList);
      displayStackVisual(stack, "push");
      await sleep(animationSpeed);
    }

    else if (token === "=") {
      if (stack.length < 2) {
        return showError("Error: Invalid assignment", traceList);
      }

      displayStackVisual(stack, "pop");
      await sleep(300);
      let valueToken = stack.pop();

      displayStackVisual(stack);
      await sleep(250);

      displayStackVisual(stack, "pop");
      await sleep(300);
      let variableName = stack.pop();

      if (!isVariable(variableName)) {
        return showError("Error: Left side must be variable A-Z", traceList);
      }

      let value = getValue(valueToken);

      if (typeof value === "string" && value.startsWith("Error")) {
        return showError(value, traceList);
      }

      symbolTable[variableName] = value;

      traceList.push("Read = → ASSIGN " + variableName + " = " + value);
      updateTrace(traceList);
      displaySymbolTable();

      displayStackVisual(stack);
      await sleep(animationSpeed);
    }

else if (token === "+" || token === "-" || token === "*" || token === "/") {
  if (stack.length < 2) {
    return showError("Error: Not enough numbers", traceList);
  }

  traceList.push(
    "Before " + token + " → stack has TOP " +
    stack[stack.length - 1] + " and below it " + stack[stack.length - 2]
  );
  updateTrace(traceList);
  displayStackVisual(stack, "hold");
  await sleep(operationPause);

  displayStackVisual(stack, "pop");
  await sleep(animationSpeed);
  let bToken = stack.pop();

  displayStackVisual(stack);
  await sleep(animationSpeed);

  displayStackVisual(stack, "pop");
  await sleep(animationSpeed);
  let aToken = stack.pop();

  let b = getValue(bToken);
  let a = getValue(aToken);

  if (typeof a === "string" && a.startsWith("Error")) {
    return showError(a, traceList);
  }

  if (typeof b === "string" && b.startsWith("Error")) {
    return showError(b, traceList);
  }

  let result;

  if (token === "+") {
    result = a + b;
  } 
  else if (token === "-") {
    result = a - b;
  } 
  else if (token === "*") {
    result = a * b;
  } 
  else if (token === "/") {
    if (b === 0) {
      return showError("Error: Cannot divide by zero", traceList);
    }

    result = a / b;
  }

  stack.push(result);

  traceList.push(
    "Read " + token +
    " → POP " + b +
    ", POP " + a +
    " → calculate " + a + " " + token + " " + b +
    " = " + result +
    " → PUSH " + result
  );

  updateTrace(traceList);

  displayStackVisual(stack, "push", [b, a], a + " " + token + " " + b);
  await sleep(operationPause);
}

    else {
      return showError("Error: Invalid token " + token, traceList);
    }
  }

  return stack;
}

function displayStackVisual(stack, action, usedOperands = [], calculationText = "") {
  let visualBox = document.getElementById("stackVisual");
  visualBox.innerHTML = "";

  if (stack.length === 0 && usedOperands.length === 0) {
    visualBox.innerHTML = "<p class='empty-stack'>Stack is empty</p>";
    return;
  }

  if (stack.length > 0) {
    let displayStack = [...stack].reverse();

    for (let i = 0; i < displayStack.length; i++) {
      let block = document.createElement("div");

      block.className = "stack-block";

      if (i === 0) {
        block.classList.add("stack-top");

        if (action === "push") {
          block.classList.add("stack-new");
        }

        if (action === "pop") {
          block.classList.add("stack-pop");
        }

        block.innerText = "TOP\n" + displayStack[i];
      } else {
        block.innerText = displayStack[i];
      }

      visualBox.appendChild(block);
    }
  }

  if (usedOperands.length > 0) {
    let usedBox = document.createElement("div");
    usedBox.className = "used-operands";

    let title = document.createElement("p");
    title.className = "used-title";
    title.innerText = "Used / Popped: " + calculationText;

    usedBox.appendChild(title);

    for (let value of usedOperands) {
      let usedBlock = document.createElement("div");

      // IMPORTANT FIX:
      // Use small chip style instead of big stack-block style
      usedBlock.className = "used-chip";
      usedBlock.innerText = value;

      usedBox.appendChild(usedBlock);
    }

    visualBox.appendChild(usedBox);
  }
}
function updateTrace(traceList) {
  let traceBox = document.getElementById("traceOutput");

  if (traceBox) {
    traceBox.value = traceList.join("\n");
    traceBox.scrollTop = traceBox.scrollHeight;
  }
}

function showError(message, traceList) {
  traceList.push(message);
  updateTrace(traceList);
  return [message];
}

function displaySymbolTable() {
  let tableText = "";

  for (let variable in symbolTable) {
    tableText += variable + " = " + symbolTable[variable] + "\n";
  }

  document.getElementById("symbolTableOutput").value = tableText;
}

function displayHistory() {
  let historyText = "";

  for (let item of historyList) {
    historyText += item + "\n\n";
  }

  document.getElementById("historyOutput").value = historyText;
}

function clearAll() {
  symbolTable = {};
  historyList = [];

  document.getElementById("input").value = "";
  document.getElementById("output").value = "";
  document.getElementById("symbolTableOutput").value = "";
  document.getElementById("historyOutput").value = "";

  if (document.getElementById("traceOutput")) {
    document.getElementById("traceOutput").value = "";
  }

  document.getElementById("stackVisual").innerHTML = "";
}

function clearInput() {
  document.getElementById("input").value = "";

  let visualBox = document.getElementById("stackVisual");
  visualBox.innerHTML = "<p class='empty-stack'>Stack cleared</p>";
}

function addToken(token) {
  let inputBox = document.getElementById("input");

  if (inputBox.value.trim() === "") {
    inputBox.value = token;
  } else {
    inputBox.value += " " + token;
  }
}

function deleteLast() {
  let inputBox = document.getElementById("input");

  if (inputBox.value.trim() === "") {
    return;
  }

  let tokens = inputBox.value.trim().split(/\s+/);
  tokens.pop();

  inputBox.value = tokens.join(" ");
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}