# The website

The home page of QA Mentor and an animated course about QA testing. It has no dependencies and no build step: open `index.html` in a browser, or put this folder on any static host.

- `lessons/*.js`: the texts and scenes
- `course.js`: reads the lesson format
- `scene.js`: draws the scenes
- `labs.js`: the experiments
- `home.js`: the home page
- `app.js`, `style.css`, `index.html`: the page, the course and the navigation

## Writing a lesson

    # Lesson title | One sentence about it
    ## Step title
    Each line is a paragraph.
    @ mia=mia 1.4,2.7 Mia; page=page(cart) 3.6,3.8 Cart; mia>page go
    ! Word: its meaning

    ## Check yourself
    ? The question
    - A wrong answer -> Why it is wrong
    * The right answer -> Why it is right

At the end of each chapter, `colour`, `about` and `picture` say how it looks on the home page.

`% name` puts an experiment from `labs.js` into a step.

A scene line continues the scene of the step before it. Its parts are separated by `;`:

| Part | Meaning |
| --- | --- |
| `id=kind(detail) x,y Label` | Add or change a thing. `x` goes from 0 to 10, `y` from 0 to 6 |
| `id 3,4` | Move it |
| `id !ok` | Mark it: `ok`, `bad`, `ask`, `look`, or nothing to remove the mark |
| `a>b go text` | A line between two things: `go`, `ok`, `bad`, `bug`, `mail`, `look`, `dash`, `stop` |
| `-id`, `-a>b`, `-*` | Remove a thing, a line, or everything |
| `# Name=value+, Name=value!` | The numbers at the top. `+` is good, `!` is bad |

The kinds are listed in `S` in `scene.js`. `tests/website.test.mjs` checks every lesson.
