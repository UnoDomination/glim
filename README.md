# Glim

A glowing pet for the BUSY Bar with a language model inside, and 26 things to do with it. It writes its own sentences,
word by word, on the bar itself, and types them out letter by letter. It talks about what you ask and about your day: the
weather, your habits, how you feel.

<p align="center"><img src="pictures/front-and-back-sakura.gif" width="720" alt="The bar turns from Glim typing a sentence on the front to the words it chooses between on the back"></p>

## See it

It types every sentence letter by letter, on the bar itself:

<p align="center"><img src="pictures/typing-space.gif" width="720" alt="Glim types a sentence, with the space background"></p>

The back display shows the words it is choosing between, and the menu:

| Choosing a word | The menu |
|---|---|
| <img src="pictures/back-choosing-words.png" alt="Back display: the words Glim chooses between"> | <img src="pictures/back-menu.png" alt="Back display: the menu"> |

It lives in space, a forest, the ocean, falling snow, green code and more. The background changes while you turn the wheel:

<p align="center"><img src="pictures/choose-a-background.gif" width="720" alt="Turning the wheel through the backgrounds"></p>

<p align="center"><img src="pictures/all-backgrounds.png" width="800" alt="Glim on 15 backgrounds"></p>

| It hatches from an egg | Focus timer |
|---|---|
| <img src="pictures/hatching.gif" alt="The egg hatches"> | <img src="pictures/focus-timer.gif" alt="The focus timer"> |
| **Snack rain** | **Front and back, green code** |
| <img src="pictures/snack-rain.gif" alt="The game Snack rain"> | <img src="pictures/front-and-back-code.gif" alt="The bar turns from front to back with the code background"> |

Recorded in the BUSY Bar emulator and drawn on its 2D bar and 3D model.

## What it does

Turn the wheel to choose its egg, press, and it hatches. Then four short steps: its name, its personality, its background
and your city. Every step can be skipped with Back, or all at once, and every choice shows on the bar while you turn: a
personality says something, the background changes, a city shows its time and weather.

Start opens the menu.

| Talk | |
|---|---|
| Ask me | Choose one of 48 topics, it writes an answer. The back display shows the words it chooses between |
| Write with me | It offers the next words, you choose them: a line you made together |
| Mind meld | Guess which word it will say next |
| Notebook | The lines you liked and the ones you wrote |

| My day | |
|---|---|
| Today | Weather, habits, focus, mood and countdown on one page |
| Check in | How are you? It keeps your last 14 days and answers you |
| Habits | Up to six, with streaks |
| Countdown | Days to a date, once or every year |
| Out the door | When to go and what to take. It learns if you run late |
| World clock | Six cities, and whether people there sleep or work |
| News | The top ten of Hacker News |

| Work | |
|---|---|
| Focus | A timer that learns your best hours, while small creatures evolve on the back display |
| Timer | Timer, stopwatch and alarm. They go on whatever Glim does |
| Breathe | Two minutes: calm, box or sleepy |
| Sign | On a call, do not disturb, back soon, or your own words |
| Watch | Bitcoin, Ethereum, euro, pound or your own link. It learns what is normal and says when it is not |
| Meeting cost | What this meeting costs, while it goes on |

| Play | |
|---|---|
| Decide | Yes or no (and why), a coin, a dice, or your own list |
| Mind reader | Left or right: it guesses your move before you make it |
| 20 questions | Think of one of 48 everyday things |
| Quick hands | How fast are you? |
| Snack rain | Turn the wheel to catch snacks, not poison |
| Copy me | Remember a row of moves that grows |
| Score board | For the table in the next room |

| Glim | |
|---|---|
| Background | 16 of them, with a darker and a lighter version |
| Set up | All 19 choices, and a tour |
| Badges | 15 to earn |

It also hatches from an egg, grows up twice (16 new topics each time), learns tricks from treats, sleeps at night, and can
remind you to drink, stretch, look up or walk.

The model and the games run on the bar and send nothing. Wi-Fi is used by: the weather and the world clock (the names of
the cities you set, then their positions, go to open-meteo.com), the news (Hacker News, when you open it), and Watch
(Coinbase for the ready ones, or your own link).

## Buttons

| | At rest | In a list | While it writes | After an answer |
|---|---|---|---|---|
| Start | The menu | Go | Stop | Another answer |
| Wheel | A trick (left and right are two cues) | Choose | Pick the next word | Another topic |
| OK (or press the wheel) | A snack; after a trick: treat | Go | Say the picked word | More like that; keeps the line |
| Back | No | Leave | Stop | Less like that |

Hold Back to leave. All choices can be made on the bar (Glim, then Set up). They are
also on the bar's web page, with a few more: your own link to watch, and the currency.

## How a language model fits

Apps run in JerryScript, an interpreter, with 512 KiB of memory. One multiplication at a time, each word would take
several seconds. But BigInt multiplication is native code. So each column of a weight matrix is one BigInt with a 16-bit
slot for every row, and `sum += x[j] * column[j]` does a whole column in one step. Training limits the weights so that no
slot can overflow into its neighbour. In the emulator, at bar speed, a word takes about 0.7 s. See `app/src/mind.js`.

The model is a transformer with 132,097 weights: 2 layers, 4 heads, 64 dimensions, about 5 bits to a weight, 1,010 words.
It learned from text made by a generator (`voice/corpus.py`) out of hand-written pieces (`voice/topics.py`). It is not a
chatbot: it knows its 48 topics, nine things that happen (rain, a habit done, a
decision) and nothing else. 48% of 400 sampled answers were not in its training text, mostly new
combinations of what it knows. Of 16,800 lines, 0.1% had two words side by side
that never stand together in the training text.

Two things about the bar's engine worth knowing: `Math.random()` starts from the same seed at every launch, and
`BigInt.asUintN` can return wrong bits.

The evolving creatures are ten weights each. The mind reader counts what you did after each of your last one, two and
three turns. 20 questions keeps a probability for each thing. With invented players: 100% guessed in 7 questions when all
answers are right, 89% when one in ten is wrong; the mind reader gets 52% against coin flips and 98% on a pattern.

Memory was the limit. A thousand words as separate strings, with a table to find them, and 1,792 decimals cost 50 KiB;
as two texts they cost 10. The words are half of all weights and none is
above 15, so two of their columns share one BigInt, 8 bits to a weight: 63 KiB less, for a sixth more time a word. With P =
low + 256 high, low a + high b is ((256 a - b) low + b P) / 256, so a pair needs one mask, two multiplications and no
unpacking, and the result is the same to the last bit. The app now peaks at about 405 to 420 of 512 KiB.

The trick brain is a softmax over six tricks for each cue, trained by policy gradient on your treats.

## Build

    cd app && npm install && npx busy-cli build

`voice/train.py` trains the models (PyTorch), `voice/check.mjs` compares the bar's engine with PyTorch, `art/make.py`
draws every animation from code, `art/sounds.py` makes the sounds.

MIT license.
