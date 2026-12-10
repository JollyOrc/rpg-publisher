// US-006: the whole run with the real parts and the real compiler on the
// invented game Lantern Coast (SCAR-015: look inside, not only "no error").
// Named todos until the merge and the publish ticket exist (SCAR-044).
// Each test writes into its own temporary folder (SCAR-047); limit measured
// at the ticket (SCAR-030).
import {describe, it} from 'vitest';

describe('US-006 AC-9: publishing Lantern Coast', () => {
  it.todo('release folder holds exactly the six release files plus _build/');
  it.todo('each PDF: a known sentence, the expected fonts, the page count');
  it.todo('the zip: exactly the six files by unzip -l, unzip -t clean');
  it.todo(
    'vault copies in Out/ under unversioned names; the report note in Out/',
  );
});

describe('US-006 AC-6: same input, same zip', () => {
  it.todo('two publishes of the same vault give byte-identical zips');
});

describe('US-006 step 3 (SCAR-022): fresh text', () => {
  it.todo(
    'a sentence added to a chapter just before publishing is in the book PDF',
  );
});

describe('US-006 AC-10: nothing else changes', () => {
  it.todo('data.json byte-equal before and after a publish');
  it.todo(
    'after "Publish, don\'t ask again" only publish.confirmReplace differs',
  );
});

describe('US-006 AC-4, AC-11 with real files', () => {
  it.todo(
    'Lantern Coast 1.1.0 next to 1.2.0 stays untouched when 1.2.0 is replaced',
  );
  it.todo(
    'a second publish while one runs is refused; also while a book export runs',
  );
});
