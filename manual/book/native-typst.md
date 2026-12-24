# Native Typst for large books

RPG Publisher carries its own Typst compiler, and most books never need
another. That compiler can use only a limited amount of memory. A long book
with many large pictures can exceed it, and the export then fails. On some
computers you can let Book use a Typst program that you installed yourself
(**Native Typst**), which does not have this limit.

## Which computers

| Computer | Native Typst |
| --- | --- |
| Mac with Apple silicon (M1 or later) | available |
| Windows, Linux and Intel Macs | not available; exports use the bundled Typst |

Only computers on which it was tested are offered it. Elsewhere the settings
say `Native Typst is unavailable in this build on this platform`. The same
line appears on a Mac with Apple silicon if you run the Intel version of
Obsidian; install the Apple silicon version.

Native Typst uses as much memory as the book needs. As an example, a book of
320 pages with many full-page pictures took about three minutes and 4 GB.
Close other large programs before such an export.

## Install Typst 0.14.2

You need exactly version **0.14.2**, the version of the bundled compiler.
Homebrew installs the newest version, which is refused.

1. Open **Terminal** and paste these lines. They download the official file
   from the
   [Typst 0.14.2 release](https://github.com/typst/typst/releases/tag/v0.14.2),
   check it, and unpack it into the folder `Typst` in your home folder:

   ```sh
   mkdir -p ~/Typst && cd ~/Typst &&
   curl -fLO https://github.com/typst/typst/releases/download/v0.14.2/typst-aarch64-apple-darwin.tar.xz &&
   echo "470aa49a2298d20b65c119a10e4ff8808550453e0cb4d85625b89caf0cedf048  typst-aarch64-apple-darwin.tar.xz" | shasum -a 256 -c &&
   tar -xf typst-aarch64-apple-darwin.tar.xz &&
   ./typst-aarch64-apple-darwin/typst --version
   ```

2. The last lines must read `typst-aarch64-apple-darwin.tar.xz: OK` and
   `typst 0.14.2 (b33de9de)`.

If you download the file with a browser instead, macOS may refuse to run it,
because it comes from outside the App Store. The lines above avoid that.

RPG Publisher never installs, updates or removes Typst. Installing or
updating the plugin downloads no compiler.

## Choose it

1. Open **Settings → RPG Publisher → Book → Book export compiler**.
2. **Choose executable**: pick the file `typst` in
   `Typst/typst-aarch64-apple-darwin` in your home folder.
3. **Test**. It must say `Typst 0.14.2 verified`.
4. In the list at the top, choose **Native Typst**.

The choice is saved only for this vault on this machine. It is not written
into your notes, presets or synced settings, so a second computer that opens
the same vault starts with **Bundled Typst**.

To go back, choose **Bundled Typst**. The path is kept. After a restart of
Obsidian, press **Test** again before you choose **Native Typst** again.

## What it is used for

Book exports use it: **Export current note as book**, **Export book…** and the
books of [Publish Game](../publish-game.md). The preview and the cards always
use the bundled compiler. Both compilers receive the same text, pictures and
fonts, and the same layout rules apply. The warnings report of each book names
the compiler, for example `Book compiler: Native Typst 0.14.2`.

A change of the setting during a run counts from the next book.

## Offline use

Exports with Native Typst work offline. A template that imports a package from
the internet (`@preview/…`) fails: requests to download packages are refused
and nothing is loaded. Copy what you need into your
[template](templates.md) instead.

## When something goes wrong

| What you see | What to do |
| --- | --- |
| `Expected Typst 0.14.2; got …` | Another version was chosen. Install 0.14.2 as above and choose that file. |
| A message that the file is missing or cannot be run | The file was moved, deleted or blocked. Choose it again and press **Test**. |
| `Native Typst timed out after 300000 ms` | One pass over the book took longer than five minutes. Close other large programs and try again; smaller pictures help too. |
| The export fails with a message from Typst | The message names the line in the Typst file and, where it is known, in your note. |

If the check of the program fails when an export starts, a notice says so and
nothing is written. RPG Publisher never switches to the bundled compiler by
itself.

**Cancel** in the progress tab of a book export stops Typst and removes its
temporary files. In Publish Game, **Cancel** stops after the current item. After
a failed or cancelled compile, the PDF of your last successful export is still
there.
