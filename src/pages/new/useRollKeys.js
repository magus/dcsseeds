import * as React from 'react';

// Reroll with r, enter or space
export function useRollKeys(roll) {
  // what moved the focus last, a clicked button also stays focused
  const used_pointer = React.useRef(true);

  React.useEffect(() => {
    function handle_keydown(event) {
      if (event.key === 'Tab' || event.key.startsWith('Arrow')) used_pointer.current = false;

      const focused = document.activeElement;
      if (!is_roll_key(event, focused, used_pointer.current)) return;

      // e.g. space scrolls the page
      event.preventDefault();
      // roll once when the key is held down
      if (event.repeat) return;

      // otherwise a clicked button is pressed when space is released
      if (used_pointer.current) focused?.blur();

      roll();
    }

    function handle_pointerdown() {
      used_pointer.current = true;
    }

    function handle_change(event) {
      // done with the version select, the keys can reroll again
      if (used_pointer.current && event.target.matches('select')) event.target.blur();
    }

    window.addEventListener('keydown', handle_keydown);
    window.addEventListener('pointerdown', handle_pointerdown);
    window.addEventListener('change', handle_change);
    return () => {
      window.removeEventListener('keydown', handle_keydown);
      window.removeEventListener('pointerdown', handle_pointerdown);
      window.removeEventListener('change', handle_change);
    };
  });
}

function is_roll_key({ key, metaKey, ctrlKey, altKey }, focused, used_pointer) {
  // e.g. cmd+r and ctrl+r refresh the page
  if (metaKey || ctrlKey || altKey) return false;

  // typing in the version select jumps to an option, enter and space open it
  if (focused?.matches('select')) return false;

  if (key === 'r' || key === 'R') return true;
  if (key !== 'Enter' && key !== ' ') return false;

  // buttons and links reached with the keyboard need these keys
  return used_pointer || !focused?.matches('a, button');
}
