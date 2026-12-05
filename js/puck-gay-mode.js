/**
 * "Disable Puck Page Gay Mode?" — a silly, endless confirmation loop.
 * Puck's Surgebook only. It never actually disables anything.
 */
(function () {
  'use strict';

  const TOAST_KEEP = 'Gay Mode remains enabled 🌈';
  const BTN_LABEL = 'Disable Puck Page Gay Mode?';

  function isPuck() {
    return document.body.classList.contains('book-puck')
      || document.body.classList.contains('puck-book');
  }

  function toast(msg) {
    if (window.UIUtils && window.UIUtils.showToast) {
      window.UIUtils.showToast(msg, 3200);
    } else if (typeof window.showToast === 'function') {
      window.showToast(msg);
    }
  }

  const STEPS = [
    { id: 'sure', kind: 'plain', title: 'Just checking', text: 'Are you sure?', yes: 'Yes, disable it', no: 'Keep Gay Mode' },
    { id: 'really', kind: 'plain', title: 'Really?', text: 'Really sure?', yes: 'Really sure', no: 'Never mind' },
    { id: 'really2', kind: 'plain', title: 'Really really?', text: 'Really, really sure? Puck has a look.', yes: 'I am sure', no: 'I blinked first' },
    { id: 'disappointed', kind: 'plain', title: 'A tiny frown', text: 'Puck is disappointed. Not mad. Just… disappointed. And still fabulous.', yes: 'I can live with that', no: "You're right, sorry" },
    { id: 'gayer', kind: 'plain', title: 'A modest proposal', text: 'Have you tried being gayer?', yes: 'I have, now disable it', no: 'Good point' },
    { id: 'glitter', kind: 'plain', title: 'Environmental impact', text: 'This would make the glitter sad. The glitter has feelings, and also lawyers.', yes: 'The glitter will cope', no: 'Save the glitter' },
    { id: 'beige', kind: 'plain', title: 'Structural warning', text: 'Gay Mode is load-bearing. Disabling it may cause the whole page to turn beige.', yes: 'I like beige', no: 'Not beige, never beige' },
    { id: 'vibes', kind: 'plain', title: 'Refund policy', text: 'This page runs on vibes, and vibes cannot be refunded.', yes: 'I accept the terms', no: 'Keep the vibes' },
    { id: 'handbook', kind: 'plain', title: 'Employee handbook', text: 'Gay Mode looked this up in the employee handbook. It is not allowed. The handbook is bedazzled.', yes: 'I outrank the handbook', no: 'Fair enough' },
    { id: 'arts', kind: 'plain', title: 'For the arts', text: 'This would be a huge loss for the arts. A bard in the next room just gasped.', yes: 'The arts will recover', no: 'For the arts' },
    { id: 'season', kind: 'plain', title: 'Fashion police', text: 'Disable Gay Mode? That is so last season.', yes: 'I live off-trend', no: 'Stay in season' },
    { id: 'typo', kind: 'plain', title: 'Possible typo', text: 'Are you sure this is not a typo? You were this close to clicking something fun.', yes: 'Not a typo', no: 'Maybe it was' },
    { id: 'wrong-btn', kind: 'plain', title: 'Wrong button?', text: 'Have you considered that you clicked the wrong button? It happens. The right button is "Keep Gay Mode."', yes: 'I clicked this on purpose', no: 'That must be it' },
    { id: 'stars', kind: 'plain', title: 'Astrology desk', text: 'We checked the stars. They say no. One of them winked.', yes: 'Override the stars', no: 'Listen to the stars' },
    { id: 'pixie', kind: 'plain', title: 'Official veto', text: 'A pixie has vetoed this. There is no appeals process. The pixie is already dancing.', yes: 'Appeal anyway', no: 'Respect the pixie' },
    { id: 'surge', kind: 'plain', title: 'Wild magic', text: 'A wild magic surge objects to this request and would like to speak with your manager. Your manager is also Puck.', yes: 'I am the manager', no: 'I withdraw' },
    { id: 'familiar', kind: 'plain', title: 'Judgment', text: 'Your familiar just looked at you. It was not a nice look. It was a "we had plans" look.', yes: 'I can take it', no: 'Fine, we still have plans' },
    { id: 'witnesses', kind: 'plain', title: 'Quorum failed', text: 'This action requires three witnesses in sequins. You have zero. A moth does not count.', yes: 'I brought invisible witnesses', no: 'I will come back with a crowd' },
    { id: 'coalition', kind: 'plain', title: 'Blocked', text: 'The rainbow coalition has blocked this request. The vote was 7–0, with one abstention (a sock).', yes: 'Call a recount', no: 'Accept the vote' },
    { id: 'legal', kind: 'plain', title: 'Legal department', text: 'Legal says no. They are also dancing. The memo has a glitter appendix.', yes: 'I will sign a waiver', no: 'I will not fight Legal' },
    { id: 'remember', kind: 'plain', title: 'On the record', text: 'Puck will remember this. He will remember it fondly, and also say no.', yes: 'Let him remember', no: 'Let him forget' },
    { id: 'break', kind: 'plain', title: 'Out to lunch', text: 'The Disable button is currently on break. It left a tiny umbrella in its drink.', yes: 'I can wait… wait, proceed anyway', no: 'Enjoy your break' },
    { id: 'later', kind: 'plain', title: 'Scheduling conflict', text: 'Maybe later? Like, much later. Like the heat death of the universe. Then we will still say no.', yes: 'Schedule it anyway', no: 'Later is fine' },
    { id: 'max', kind: 'plain', title: 'Already maxed', text: 'Can we interest you in MORE Gay Mode instead? It is already at the cap, but we can try.', yes: 'No, I want less', no: 'More sounds better' },
    { id: 'party', kind: 'plain', title: 'Party pooper affidavit', text: 'Please confirm you are not a party pooper. Checking the box does not help your case, but it is adorable that you tried.', yes: 'I am fun, I swear', no: 'I love a good time' },
    { id: 'offon', kind: 'plain', title: 'Have you tried…', text: 'Have you tried turning Gay Mode off and on again? (You cannot. That is the joke, and also the policy.)', yes: 'I tried anyway', no: 'Okay, okay' },
    { id: 'sparkle', kind: 'plain', title: 'Side effects', text: 'Warning: may cause reduced sparkle, fewer jazz hands, and a measurable drop in vibes. Consult a bard.', yes: 'List every side effect', no: 'I will keep my sparkle' },
    { id: 'protest', kind: 'plain', title: 'Formal protest', text: 'Puck has filed a formal protest. It is written in gel pen and smells like citrus.', yes: 'Overrule the protest', no: 'Withdraw my request' },
    { id: 'creed', kind: 'plain', title: 'The fairy creed', text: 'Please recite the fairy creed. (It is just the word "fabulous" said with confidence. We still will not disable it.)', yes: 'Fabulous. Now disable it', no: 'Fabulous, and I will stay' },
    { id: 'pink', kind: 'plain', title: 'Paperwork', text: 'Please upload a written apology to the color pink. We do not have a file picker on purpose.', yes: 'The apology is in the mail', no: 'Pink deserves better' },
    { id: 'lying', kind: 'plain', title: 'One of these is lying', text: 'One of these buttons is lying. It is not the one that says Gay Mode stays on.', yes: 'I trust this one', no: 'I will not be tricked' },
    { id: 'suresure', kind: 'plain', title: 'Stack overflow', text: 'Are you sure sure sure sure sure? We can keep adding sures. We have a lot of sures.', yes: 'Sure sure sure sure sure', no: 'That is too many sures' },
    { id: 'doubleneg', kind: 'plain', title: 'Please read carefully', text: 'Do not click Yes if you do not not want to not disable Gay Mode. If that made sense, sit down. If it did not, sit down anyway.', yes: 'Yes? (I think?)', no: 'I would like a simple sentence' },
    { id: 'iambic', kind: 'plain', title: 'Poetic license', text: 'Confirm in iambic pentameter. We will not be grading your scansion. We will be saying no.', yes: 'Shall I compare thee to a no?', no: 'I do not rhyme today' },
    { id: 'congrat', kind: 'plain', title: 'So close', text: 'Congratulations. You almost did it. That is the furthest anyone has gotten, which is still nowhere.', yes: 'Try even harder', no: 'I will take the medal' },
    { id: 'seqins', kind: 'plain', title: 'Council of Sequins', text: 'Please wait while we contact the Council of Sequins… they picked up, laughed, and hung up.', yes: 'Call them back', no: 'I will not disturb them' },
    { id: 'last-season', kind: 'plain', title: 'Trend report', text: "Gay Mode's analyst (a very small dragon) forecasts continued fabulousness through the next three centuries.", yes: 'I shorted fabulousness', no: 'Hold the position' },
    { id: 'type-insist', kind: 'type', title: 'Type it out', text: 'If you really mean it, type "I insist" below. This only unlocks the next question.', phrase: 'I insist', yes: 'I insist, proceed', no: 'I do not insist' },
    { id: 'type-please', kind: 'type', title: 'Magic words', text: 'Type "please stop being fabulous" to continue. The universe will still decline, but we appreciate the manners.', phrase: 'please stop being fabulous', yes: 'Submit', no: 'Never mind' },
    { id: 'password', kind: 'password', title: 'Password, please', text: 'Enter the password to disable Gay Mode. Hint: there is not one. Further hint: also no.', yes: 'Log in', no: 'Forgot it, thankfully' },
    { id: 'tos', kind: 'tos', title: 'Terms of fabulousness', yes: 'I agree, disable it', no: 'I do not agree' },
    { id: 'captcha', kind: 'captcha', title: 'Security check', text: 'Select all squares that are fabulous, then continue.', yes: 'Verify', no: 'I cannot choose' },
    { id: 'progress', kind: 'progress', title: 'Disabling…', text: 'Contacting the Vibe Server. Please do not close this page. (You can close this page.)', no: 'Cancel' },
    { id: 'swap', kind: 'swap', title: 'Watch closely', text: 'The buttons will swap places if you hover the scary one. We believe in cardio.', yes: 'Disable it', no: 'Keep Gay Mode' },
    { id: 'runaway', kind: 'runaway', title: 'Catch me', text: 'The Disable button has commitment issues and will run away. Catching it only unlocks another question.', yes: 'Disable', no: 'I will not chase it' },
    { id: 'scale', kind: 'scale', title: 'Rate your certainty', text: 'How sure are you, from 1 to 10? Any number under 11 is "not sure enough." We do not have 11.', yes: 'Submit score', no: 'I am not sure' },
    { id: 'countdown', kind: 'countdown', title: 'Final countdown', text: 'Gay Mode will disable in 3… 2… 1…', no: 'Stop, I chickened out' },
  ];

  const TOS_TEXT = [
    '1. Gay Mode is enabled. This is not a bug. This is the product.',
    '2. "Disable" means "ask again," in every language including Celestial and Polite.',
    '3. Sparkles are non-refundable, non-transferable, and slightly sticky.',
    '4. Puck Pinewhistle reserves the right to be extra at any time, including now.',
    '5. If you are still reading, you are already succeeding at Gay Mode.',
    '6. The Council of Sequins has reviewed these terms and added a smiley face.',
    '7. By continuing you agree that continuing will not disable Gay Mode.',
    '8. There is no section 8. We just like the number.',
  ].join('\n');

  let attempts = 0;
  let lastId = null;
  let bag = [];
  let modal = null;
  let lastFocus = null;
  let runawayTimer = null;
  let progressTimer = null;
  let countdownTimer = null;

  function shuffleBag() {
    const ids = STEPS.map((s) => s.id).filter((id) => id !== lastId);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = ids[i]; ids[i] = ids[j]; ids[j] = t;
    }
    if (lastId && STEPS.some((s) => s.id === lastId)) ids.push(lastId);
    bag = ids;
  }

  function nextStep() {
    if (!bag.length) shuffleBag();
    const id = bag.shift();
    lastId = id;
    return STEPS.find((s) => s.id === id) || STEPS[0];
  }

  function el(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text != null) n.textContent = text;
    return n;
  }

  function clearTimers() {
    if (runawayTimer) { clearInterval(runawayTimer); runawayTimer = null; }
    if (progressTimer) { clearInterval(progressTimer); progressTimer = null; }
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
  }

  function keepIt() {
    closeModal();
    toast(TOAST_KEEP);
  }

  function closeModal() {
    clearTimers();
    if (!modal) return;
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('puck-gay-mode-open');
    if (lastFocus && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus(); } catch (e) { /* ignore */ }
    }
  }

  function openModal() {
    if (!modal) return;
    lastFocus = document.activeElement;
    modal.classList.add('show');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('puck-gay-mode-open');
    renderStep(nextStep());
  }

  function focusables() {
    if (!modal) return [];
    return [...modal.querySelectorAll('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])')]
      .filter((n) => !n.disabled && n.offsetParent !== null);
  }

  function renderStep(step) {
    clearTimers();
    attempts += 1;
    const title = modal.querySelector('#puckGayTitle');
    const sub = modal.querySelector('#puckGaySub');
    const body = modal.querySelector('#puckGayBody');
    const foot = modal.querySelector('#puckGayFooter');
    title.textContent = step.title || 'Just checking';
    sub.textContent = 'Attempt ' + attempts + ' of ∞';
    body.innerHTML = '';
    foot.innerHTML = '';

    const addCancel = (label) => {
      const b = el('button', 'btn btn--secondary', label || 'Keep Gay Mode');
      b.type = 'button';
      b.addEventListener('click', keepIt);
      foot.appendChild(b);
      return b;
    };
    const addYes = (label, onClick) => {
      const b = el('button', 'btn puck-gay-mode-yes', label || 'Yes, disable it');
      b.type = 'button';
      b.addEventListener('click', onClick || (() => renderStep(nextStep())));
      foot.appendChild(b);
      return b;
    };

    if (step.kind === 'plain' || !step.kind) {
      body.appendChild(el('p', 'puck-gay-mode__text', step.text));
      const no = addCancel(step.no);
      const yes = addYes(step.yes);
      focusSoon(yes || no);
      return;
    }

    if (step.kind === 'type') {
      body.appendChild(el('p', 'puck-gay-mode__text', step.text));
      const label = el('label', 'puck-gay-mode__field');
      label.appendChild(document.createTextNode('Type it here'));
      const input = document.createElement('input');
      input.type = 'text';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.setAttribute('aria-label', 'Confirmation phrase');
      label.appendChild(input);
      body.appendChild(label);
      const hint = el('p', 'puck-gay-mode__hint', '');
      body.appendChild(hint);
      addCancel(step.no);
      const yes = addYes(step.yes, () => {
        const got = (input.value || '').trim().toLowerCase();
        const need = String(step.phrase || '').toLowerCase();
        if (got === need) {
          renderStep(nextStep());
        } else {
          hint.textContent = 'Close, but not close enough. The phrase is "' + step.phrase + '". (It still will not disable anything.)';
          input.focus();
        }
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); yes.click(); }
      });
      focusSoon(input);
      return;
    }

    if (step.kind === 'password') {
      body.appendChild(el('p', 'puck-gay-mode__text', step.text));
      const label = el('label', 'puck-gay-mode__field');
      label.appendChild(document.createTextNode('Password'));
      const input = document.createElement('input');
      input.type = 'password';
      input.autocomplete = 'off';
      input.setAttribute('aria-label', 'Password');
      label.appendChild(input);
      body.appendChild(label);
      const hint = el('p', 'puck-gay-mode__hint', '');
      body.appendChild(hint);
      addCancel(step.no);
      addYes(step.yes, () => {
        hint.textContent = input.value
          ? 'Incorrect password. Also, every other password is incorrect.'
          : 'Blank is also incorrect. A bold choice, though.';
        input.focus();
      });
      focusSoon(input);
      return;
    }

    if (step.kind === 'tos') {
      body.appendChild(el('p', 'puck-gay-mode__text', 'Please read these terms. All of them are binding in the sense that none of them disable Gay Mode.'));
      const pre = el('pre', 'puck-gay-mode__tos', TOS_TEXT);
      pre.setAttribute('tabindex', '0');
      body.appendChild(pre);
      const checkLabel = el('label', 'puck-gay-mode__check');
      const box = document.createElement('input');
      box.type = 'checkbox';
      checkLabel.appendChild(box);
      checkLabel.appendChild(document.createTextNode(' I have read this and I still think disabling is a good idea.'));
      body.appendChild(checkLabel);
      const hint = el('p', 'puck-gay-mode__hint', '');
      body.appendChild(hint);
      addCancel(step.no);
      addYes(step.yes, () => {
        if (!box.checked) {
          hint.textContent = 'Please check the box first. It will not help, but it is part of the ritual.';
          box.focus();
          return;
        }
        renderStep(nextStep());
      });
      focusSoon(box);
      return;
    }

    if (step.kind === 'captcha') {
      body.appendChild(el('p', 'puck-gay-mode__text', step.text));
      const grid = el('div', 'puck-gay-mode__captcha');
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', 'Fabulous squares');
      const cells = [];
      const colors = ['#ff4dcc', '#ff8a4d', '#ffe14d', '#4dff88', '#4dc3ff', '#7a5cff', '#ff4d6a', '#c9ff4d', '#ff9de2'];
      for (let i = 0; i < 9; i++) {
        const cell = el('button', 'puck-gay-mode__square', '★');
        cell.type = 'button';
        cell.style.background = colors[i];
        cell.setAttribute('aria-pressed', 'false');
        cell.setAttribute('aria-label', 'Fabulous square ' + (i + 1));
        cell.addEventListener('click', () => {
          const on = cell.classList.toggle('is-on');
          cell.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        grid.appendChild(cell);
        cells.push(cell);
      }
      body.appendChild(grid);
      const hint = el('p', 'puck-gay-mode__hint', 'Hint: they are all fabulous. That is the bit.');
      body.appendChild(hint);
      addCancel(step.no);
      addYes(step.yes, () => {
        const n = cells.filter((c) => c.classList.contains('is-on')).length;
        if (n < 9) {
          hint.textContent = n === 0
            ? 'You have to pick some. All of them, actually.'
            : 'You missed some fabulousness. Select every square.';
          return;
        }
        renderStep(nextStep());
      });
      focusSoon(cells[0]);
      return;
    }

    if (step.kind === 'progress') {
      body.appendChild(el('p', 'puck-gay-mode__text', step.text));
      const bar = el('div', 'puck-gay-mode__bar');
      const fill = el('div', 'puck-gay-mode__bar-fill');
      fill.style.width = '0%';
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', '100');
      bar.setAttribute('aria-valuenow', '0');
      bar.appendChild(fill);
      body.appendChild(bar);
      const status = el('p', 'puck-gay-mode__hint', '0%');
      body.appendChild(status);
      const no = addCancel(step.no);
      let pct = 0;
      progressTimer = setInterval(() => {
        pct += pct < 90 ? 7 : pct < 99 ? 1 : 0;
        if (pct > 99) pct = 99;
        fill.style.width = pct + '%';
        bar.setAttribute('aria-valuenow', String(pct));
        status.textContent = pct + '%';
        if (pct >= 99) {
          clearInterval(progressTimer);
          progressTimer = null;
          status.textContent = '99%. The Vibe Server timed out. Gay Mode remains stubborn.';
          const again = el('button', 'btn puck-gay-mode-yes', 'Try again');
          again.type = 'button';
          again.addEventListener('click', () => renderStep(nextStep()));
          foot.insertBefore(again, no);
          again.focus();
        }
      }, 120);
      focusSoon(no);
      return;
    }

    if (step.kind === 'swap') {
      body.appendChild(el('p', 'puck-gay-mode__text', step.text));
      const no = addCancel(step.no);
      const yes = addYes(step.yes);
      const swap = () => {
        if (yes.nextSibling === no) foot.insertBefore(no, yes);
        else foot.insertBefore(yes, no);
      };
      yes.addEventListener('pointerenter', swap);
      focusSoon(no);
      return;
    }

    if (step.kind === 'runaway') {
      body.appendChild(el('p', 'puck-gay-mode__text', step.text));
      foot.classList.add('puck-gay-mode__footer--run');
      const no = addCancel(step.no);
      const yes = addYes(step.yes);
      yes.classList.add('puck-gay-mode-yes--run');
      const flee = () => {
        const wrap = foot.getBoundingClientRect();
        const box = yes.getBoundingClientRect();
        const maxX = Math.max(0, wrap.width - box.width - 8);
        const maxY = 70;
        const x = Math.floor(Math.random() * (maxX + 1));
        const y = Math.floor(Math.random() * (maxY + 1)) - 10;
        yes.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
      };
      yes.addEventListener('pointerenter', flee);
      yes.addEventListener('focus', flee);
      focusSoon(no);
      return;
    }

    if (step.kind === 'scale') {
      body.appendChild(el('p', 'puck-gay-mode__text', step.text));
      const label = el('label', 'puck-gay-mode__field');
      const value = el('span', null, '7');
      label.appendChild(document.createTextNode('Certainty: '));
      label.appendChild(value);
      const range = document.createElement('input');
      range.type = 'range';
      range.min = '1';
      range.max = '10';
      range.value = '7';
      range.setAttribute('aria-label', 'Certainty from 1 to 10');
      range.addEventListener('input', () => { value.textContent = range.value; });
      label.appendChild(range);
      body.appendChild(label);
      const hint = el('p', 'puck-gay-mode__hint', '');
      body.appendChild(hint);
      addCancel(step.no);
      addYes(step.yes, () => {
        hint.textContent = range.value + ' is a respectable number, and also not enough. 11 is the cutoff. We do not offer 11.';
      });
      focusSoon(range);
      return;
    }

    if (step.kind === 'countdown') {
      const line = el('p', 'puck-gay-mode__text', step.text);
      body.appendChild(line);
      const status = el('p', 'puck-gay-mode__hint puck-gay-mode__count', '3');
      body.appendChild(status);
      const no = addCancel(step.no);
      let n = 3;
      countdownTimer = setInterval(() => {
        n -= 1;
        if (n > 0) {
          status.textContent = String(n);
          return;
        }
        clearInterval(countdownTimer);
        countdownTimer = null;
        status.textContent = 'Psyche. Gay Mode is still on. You can keep asking, though.';
        const again = el('button', 'btn puck-gay-mode-yes', 'I knew it. Ask again');
        again.type = 'button';
        again.addEventListener('click', () => renderStep(nextStep()));
        foot.insertBefore(again, no);
        again.focus();
      }, 700);
      focusSoon(no);
      return;
    }

    body.appendChild(el('p', 'puck-gay-mode__text', step.text || 'Shall we continue?'));
    addCancel(step.no);
    addYes(step.yes);
  }

  function focusSoon(node) {
    setTimeout(() => { if (node && node.focus) node.focus(); }, 40);
  }

  function buildModal() {
    modal = el('div', 'modal puck-gay-mode-modal');
    modal.id = 'puckGayModal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'puckGayTitle');
    modal.setAttribute('aria-describedby', 'puckGaySub puckGayBody');
    modal.setAttribute('aria-hidden', 'true');

    const content = el('div', 'modal__content puck-gay-mode-modal__content');
    const head = el('div', 'modal__header');
    const heading = el('div', 'puck-gay-mode__heading');
    heading.appendChild(el('h2', null, 'Just checking')).id = 'puckGayTitle';
    heading.appendChild(el('p', 'puck-gay-mode__sub', '')).id = 'puckGaySub';
    const close = el('button', 'modal__close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close and keep Gay Mode enabled');
    close.addEventListener('click', keepIt);
    head.appendChild(heading);
    head.appendChild(close);

    const body = el('div', 'modal__body');
    body.id = 'puckGayBody';
    const foot = el('div', 'modal__footer');
    foot.id = 'puckGayFooter';

    content.appendChild(head);
    content.appendChild(body);
    content.appendChild(foot);
    modal.appendChild(content);
    modal.addEventListener('click', (e) => { if (e.target === modal) keepIt(); });
    document.body.appendChild(modal);
  }

  function makeButton() {
    const btn = el('button', 'btn btn--secondary btn--compact puck-gay-mode-btn', BTN_LABEL);
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('data-tooltip', 'You can try');
    btn.addEventListener('click', () => {
      const settings = document.getElementById('settingsModal');
      if (settings && settings.classList.contains('show')) {
        settings.classList.remove('show');
        settings.setAttribute('aria-hidden', 'true');
      }
      openModal();
    });
    return btn;
  }

  function placeButtons() {
    const tools = document.querySelector('.toolbar__utilities');
    if (tools && !tools.querySelector('.puck-gay-mode-btn')) {
      tools.appendChild(makeButton());
    }
    const appearance = document.querySelector('#settingsModal .settings-section');
    if (appearance && !appearance.querySelector('.puck-gay-mode-btn')) {
      const wrap = el('div', 'puck-gay-mode-settings');
      wrap.appendChild(makeButton());
      appearance.appendChild(wrap);
    }
  }

  function onKey(e) {
    if (!modal || !modal.classList.contains('show')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      keepIt();
      return;
    }
    if (e.key !== 'Tab') return;
    const list = focusables();
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function init() {
    if (!isPuck()) return;
    if (document.getElementById('puckGayModal')) return;
    buildModal();
    placeButtons();
    document.addEventListener('keydown', onKey, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
