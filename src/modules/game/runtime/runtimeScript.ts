export const RUNTIME_SCRIPT = String.raw`
(function () {
  var def = JSON.parse(document.getElementById('game-def').textContent);
  var sessionId = document.getElementById('session-id').textContent;
  var hash = document.getElementById('session-hash').textContent;
  var renderMap = JSON.parse(document.getElementById('render-map').textContent);
  var displayFields = JSON.parse(document.getElementById('display-fields').textContent);
  var app = document.getElementById('app');
  var started = false;
  var finished = false;
  var startedAt = 0;
  var answers = [];

  function send(type, payload) {
    var message = { type: type, sessionId: sessionId, hash: hash };
    if (payload) {
      Object.keys(payload).forEach(function (key) { message[key] = payload[key]; });
    }
    parent.postMessage(message, '*');
  }

  window.addEventListener('message', function (event) {
    var message = event.data;
    if (!message || message.sessionId !== sessionId || message.hash !== hash) return;
    if (message.type === 'START' && !started) {
      started = true;
      startedAt = Date.now();
      render();
    }
    if (message.type === 'STOP') {
      finished = true;
    }
  });

  send('READY');

  function make(tag, className, text) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function makeButton(text, onClick, className) {
    var button = make('button', className || 'button', text);
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
  }

  function clear() {
    app.textContent = '';
  }

  function addAnswer(round, value) {
    answers.push({ roundId: round.id, value: value, responseMs: Date.now() - startedAt });
  }

  function finish() {
    if (finished) return;
    finished = true;
    send('RESULT', { answers: answers });
  }

  function render() {
    var renderer = renderMap[def.templateId];
    if (renderer === 'memory') { renderMemory(); return; }
    if (renderer === 'choice') { renderChoice(); return; }
    if (renderer === 'sudoku') { renderSudoku(); return; }
    if (renderer === 'reflex') { renderReflex(); return; }
    send('ABORT', { reason: 'unknown-template' });
  }

  function renderChoice() {
    var index = 0;
    function show() {
      if (index >= def.rounds.length) { finish(); return; }
      var round = def.rounds[index];
      clear();
      app.appendChild(make('p', 'meta', def.meta.category));
      var displayField = displayFields[def.templateId] || 'question';
      app.appendChild(make('h1', 'title', round[displayField]));
      if (round.prompt) app.appendChild(make('p', 'prompt', round.prompt));
      var options = make('div', 'options');
      round.options.forEach(function (option, optionIndex) {
        options.appendChild(makeButton(String(option), function () {
          addAnswer(round, optionIndex);
          index += 1;
          show();
        }));
      });
      app.appendChild(options);
    }
    show();
  }

  function renderMemory() {
    var index = 0;
    function showSequence() {
      if (index >= def.rounds.length) { finish(); return; }
      var round = def.rounds[index];
      var picked = [];
      clear();
      app.appendChild(make('p', 'prompt', round.prompt || 'Mémorise la séquence'));
      var display = make('div', 'sequence');
      app.appendChild(display);
      var cursor = 0;
      function step() {
        if (cursor >= round.sequence.length) { window.setTimeout(showChoices, 350); return; }
        display.textContent = round.sequence[cursor];
        cursor += 1;
        window.setTimeout(step, def.config.showMs);
      }
      function showChoices() {
        clear();
        app.appendChild(make('p', 'prompt', 'Rejoue la séquence dans l’ordre'));
        var choices = make('div', 'choices');
        round.choices.forEach(function (symbol) {
          var button = makeButton(symbol, function () {
            picked.push(symbol);
            button.disabled = true;
            if (picked.length === round.sequence.length) {
              addAnswer(round, picked.slice());
              index += 1;
              showSequence();
            }
          }, 'choice');
          choices.appendChild(button);
        });
        app.appendChild(choices);
      }
      step();
    }
    showSequence();
  }

  function renderSudoku() {
    var index = 0;
    function show() {
      if (index >= def.rounds.length) { finish(); return; }
      var round = def.rounds[index];
      var size = def.config.size;
      clear();
      app.appendChild(make('p', 'prompt', round.prompt || 'Complète la grille'));
      var grid = make('div', 'sudoku');
      grid.style.gridTemplateColumns = 'repeat(' + size + ', 1fr)';
      var inputs = [];
      for (var row = 0; row < size; row += 1) {
        var values = [];
        for (var col = 0; col < size; col += 1) {
          var input = document.createElement('input');
          input.type = 'text';
          input.inputMode = 'numeric';
          input.maxLength = 1;
          var given = round.grid[row][col];
          if (given !== 0) {
            input.value = String(given);
            input.readOnly = true;
            input.className = 'given';
          }
          values.push(input);
          grid.appendChild(input);
        }
        inputs.push(values);
      }
      app.appendChild(grid);
      app.appendChild(makeButton('Valider', function () {
        var result = [];
        for (var r = 0; r < size; r += 1) {
          var line = [];
          for (var c = 0; c < size; c += 1) {
            line.push(parseInt(inputs[r][c].value, 10) || 0);
          }
          result.push(line);
        }
        addAnswer(round, result);
        index += 1;
        show();
      }, 'button primary'));
    }
    show();
  }

  function renderReflex() {
    var index = 0;
    function show() {
      if (index >= def.rounds.length) { finish(); return; }
      var round = def.rounds[index];
      clear();
      app.appendChild(make('p', 'prompt', round.prompt || 'Réagis au signal'));
      var stimulus = make('div', 'stimulus');
      stimulus.style.backgroundColor = round.stimulus;
      app.appendChild(stimulus);
      var zone = make('div', 'touch-zone');
      app.appendChild(zone);
      var downX = 0;
      zone.addEventListener('pointerdown', function (event) { downX = event.clientX; });
      zone.addEventListener('pointerup', function (event) {
        if (finished) return;
        var delta = event.clientX - downX;
        var action = 'tap';
        if (Math.abs(delta) > 40) action = delta < 0 ? 'swipe_left' : 'swipe_right';
        addAnswer(round, action);
        index += 1;
        window.setTimeout(show, 200);
      });
    }
    show();
  }
})();
`;
