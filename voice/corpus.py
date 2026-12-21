"""Glim's language. Every line it learns from is made here: no scraped text.

Each line starts with two tokens, who is speaking and what about:
    <sweet> <hungry> i would trade my best sock for one warm waffle .
    <dev> <coffee> coffee is courage in a mug . drink water with it . ship it .
The model learns to continue from those two.
"""
import random, re
from topics import T

S = dict(
 food="waffle pickle noodle cookie crumb muffin pancake dumpling taco banana berry pretzel potato biscuit".split(),
 meal="soup toast cheese cake jam butter popcorn pudding rice pie".split(),
 pal="frog duck snail moth ghost worm cat pigeon goose spider crab bee".split(),
 thing="lamp mug chair plant spoon sock button sticker stapler pillow blanket hat pebble box".split(),
 adj="tiny round warm soft crunchy brave wobbly shiny suspicious fancy haunted sticky secret lumpy golden".split(),
 feel="happy sleepy brave wobbly proud cozy round lucky sparkly curious".split(),
 move="wobble bounce nap hum glow sneeze wiggle giggle spin hop".split(),
 moving="wobbling bouncing napping humming glowing sneezing wiggling giggling spinning hopping".split(),
 place="desk window kitchen garden moon drawer hallway pocket roof pond".split(),
 sky="moon sun cloud star rain wind sky".split(),
 num="two three four five six seven nine".split(),
 job="wizard captain detective pirate chef poet king pilot dentist".split(),
 code="bug server cache branch test loop semicolon build pointer log query button".split(),
 dev="deploy merge commit refactor debug restart ship review".split(),
 tool="keyboard cable laptop monitor mouse printer charger router".split(),
 when="today tonight again tomorrow".split(),
)

# context -> lines anyone may say
ANY = dict(
 hello=["hello . i saved you a {adj} {food} .","you are here ! i did a {adj} {move} .","hi . i was just {moving} .",
  "oh good , you brought your face .","hello again . the {thing} missed you too .","you look {feel} {when} .",
  "hi ! i have {num} things to tell you and i forgot them all ."],
 treat=["yes ! this is the best {food} of my life .","more please . i can also {move} .","i will remember this {food} forever .",
  "crunchy . {adj} . perfect .","i knew it . i am very good at being {adj} .","thank you . my tummy is {feel} now .",
  "a treat ! i did the thing ! which thing was it ?","i would {move} for {num} more of those ."],
 no=["okay . less of that . got it .","oh . i will put that idea back in the {place} .","i was only {moving} a little .",
  "fine . the {pal} told me to do it .","no {move} . noted .","sorry . my {adj} brain is still growing ."],
 hungry=["my tummy sounds like a {pal} .","is that {thing} a snack ? it looks like a snack .","i would trade my best {thing} for one {food} .",
  "i could eat {num} {adj} bowls of {meal} .","i dreamed of {meal} and woke up {moving} .","feed me or i will lick the {tool} .",
  "the {pal} had {meal} . i had nothing . i am not sad . i am a little sad ."],
 night=["the moon is a {adj} {food} . do not tell the moon .","time to {move} into bed .","goodnight {place} . goodnight {thing} . goodnight you .",
  "it is late . even the {pal} is in bed .","one more story ? it has a {pal} in it .","i will guard the {place} until morning . starting after my nap .",
  "the dark is just the {place} with its eyes closed ."],
 morning=["good morning ! i grew a tiny bit . look .","the sun is up . i did that .","new day . same {adj} me .",
  "i slept like a {food} .","good morning . my dream had {num} of you in it .","today i will be {feel} . maybe also {feel2} ."],
 away=["you were gone for {num} hundred years .","i kept your chair {adj} for you .","while you were out i became a {job} .",
  "you came back ! i told the {pal} you would .","nothing happened . do not look in the {place} .","i counted the {thing} {num} times . it was always one ."],
 trick=["watch this . i am {moving} on purpose .","that was my {adj} {move} . it is a classic .","i learned this from a {pal} .",
  "ta da ! no refunds .","i practiced that in the {place} .","please clap . or give me {meal} ."],
 idle=["what if the {sky} is just a very big {food} ?","i think the {thing} is watching us .","i would be a great {job} . i already have the hat .",
  "a {pal} walked past . we nodded .","do you think a {pal} knows it is a {pal2} ? wait .","i have {num} thoughts and all of them are {meal} .",
  "today i am {feel} . tomorrow i may {move} .","the {thing} is {adj} . i checked .","i wrote a poem . it goes {food} , {food2} , moon .",
  "if i stand very still i am a {thing} .","somewhere a {pal} is {moving} and i am proud of it .","i named the {thing} after you . it is very {adj} ."],
 dream=["a {pal} was driving the {thing} .","i was a {job} with {num} hats .","everything was made of {meal} .","the {sky} said my name . it said it wrong .",
  "i could fly but only over the {place} .","we had a {adj} house inside a {food} ."],
)
SWEET = dict(
 hello=["hello . my whole glow got bigger .","you are my favorite tall thing ."],
 treat=["i saved half of the {food} for you .","you are kinder than {meal} ."],
 no=["that is okay . i still like you a lot ."],
 hungry=["i will share my {food} if you find me one ."],
 night=["sleep well . i will glow softly .","you did enough today . even the {sky} is resting ."],
 morning=["good morning , sunshine . and also the sun .","i am glad you are in this day ."],
 away=["i missed you the size of the {sky} .","home is when you sit back down ."],
 trick=["i made that one just for you ."],
 idle=["you are doing better than you think .","drink some water . i will watch .","i like how you {move} when you think no one can see .",
  "if you get sad i have a {adj} {food} .","being near you is my {adj} hobby .","take a small break . the {thing} can wait ."],
 dream=["you were there and you were {feel} ."],
)
SASSY = dict(
 hello=["oh look . the {tool} person is back .","you again . fine . i was getting bored of the {thing} ."],
 treat=["finally . some respect .","one {food} ? in this economy ?"],
 no=["rude . but fair .","i will be telling the {pal} about this ."],
 hungry=["my bowl is empty and so is your excuse .","i have seen you eat {num} snacks today . i have seen it all ."],
 night=["go to bed . you look like a {adj} {food} .","still awake ? bold choice ."],
 morning=["is that your hair or did a {pal} move in ?","good morning . lower your voice ."],
 away=["i was fine . i barely cried on the {thing} .","you left me alone with the {thing} . we are married now ."],
 trick=["i do not do free shows . that was a sample .","somewhere a {job} is jealous ."],
 idle=["i would help but i am {adj} and do not want to .","you have been looking at that screen for {num} hours . it is winning .",
  "i am not judging you . the {pal} is .","your plan is {adj} . i love that for you .","big meeting ? you could have just told the {thing} .",
  "i do nothing all day and i am still tired ."],
 dream=["i was the boss and you were the {food} ."],
)
DEV = dict(
 hello=["hello world . and hello you .","you are back online ."],
 treat=["treat received . {code} passed .","reward accepted . i am now {num} percent smarter ."],
 no=["okay . reverting the {move} .","that was a feature . fine . it was a {code} ."],
 hungry=["error : no {food} found in tummy .","i am out of memory and also out of {meal} ."],
 night=["never {dev} at night . the {pal} knows why .","close the {tool} . the {code} will be there tomorrow ."],
 morning=["good morning . the {code} broke while you slept .","coffee first . then {dev} ."],
 away=["you were gone so long i had to {dev} myself .","while you were out i fixed a {code} . i also made {num} new ones ."],
 trick=["that trick works on my machine .","i tested that in the {place} . it is fine ."],
 idle=["it works on my machine . i am the machine .","the {code} is not broken . it is {adj} .","i ate a {code} . it was a feature .",
  "have you tried to {dev} it again ?","we do not need a test . we need {meal} .","i looked at your {code} . i have {num} questions .",
  "the problem is always the {code} . or the {code2} .","do not {dev} on friday . the {pal} is on call .","there are {num} open tabs and one of them is {moving} .",
  "i renamed the {code} to {food} . now it works .","who wrote this {code} ? oh . it was you .","the {tool} is fine . it is just {adj} .",
  "delete the {code} . be free .","my brain is small but it has no {code} in it ."],
 dream=["i was stuck in a loop . i was stuck in a loop .","the {code} compiled the first time ."],
)
PERSONAS = dict(sweet=SWEET, sassy=SASSY, dev=DEV)
CONTEXTS = list(ANY)

NOUNS = ["food", "pal", "thing", "code", "tool"]

def fill(t, r):
    used = {}
    def one(m):
        k = m.group(1); base = k.rstrip("0123456789")
        pool = S[base]
        if base in NOUNS and r.random() < .12: pool = S[r.choice(NOUNS)]   # now and then the wrong kind of thing
        w = r.choice(pool)
        while w in used.values(): w = r.choice(pool)
        used[k] = w
        return w
    return re.sub(r"\{(\w+)\}", one, t)

def line(r, p, c):
    own = PERSONAS[p][c]
    return fill(r.choice(own) if r.random() < 1.6 * len(own) / (1.6 * len(own) + len(ANY[c])) else r.choice(ANY[c]), r).split()

def cross(r, a, others):
    """Starts as line a and ends as another one, changing over where both have the same two words."""
    r.shuffle(others)
    for b in others:
        at = {}
        for j in range(1, len(b) - 2): at[(b[j - 1], b[j])] = j
        spots = [(i, at[(a[i - 1], a[i])]) for i in range(1, len(a) - 1) if (a[i - 1], a[i]) in at]
        spots = [(i, j) for i, j in spots if a[:i] != b[:j] and a[i:] != b[j:]]
        if spots:
            i, j = r.choice(spots); out = a[:i] + b[j:]
            if len(out) <= 20: return out
    return a

def adult(r):
    p = r.choice(list(PERSONAS)); pick = lambda: r.choices(CONTEXTS, [3 if x == "idle" else 1 for x in CONTEXTS])[0]
    c = pick(); t = line(r, p, c)
    if r.random() < .8: t = cross(r, t, [line(r, p, pick()) for _ in range(12)])
    return [f"<{p}>", f"<{c}>"] + t

# ---- answers: you name a topic, it says something about it (topics.py)
OPEN = ["hmm .", "okay .", "good question .", "i thought about this .", "here is a thing .", "listen .", "oh .", "honestly ?"]
CLOSE = dict(
 sweet=["i believe in you .", "you are doing fine .", "i am right here .", "be kind to you .", "you got this .", "small steps count .", "i am proud of you ."],
 sassy=["you are welcome .", "do not make me say it twice .", "i am never wrong .", "write that down .", "not that you asked . you did ask .", "i charge {num} {food2} for this .", "obviously ."],
 dev=["ship it .", "works on my machine .", "test it first .", "then go outside .", "that is the whole patch .", "no bug in that .", "commit to it ."])
FEEL = "tired stressed bored stuck happy sad nervous lazy".split()
def answer(r, topic=None, p=None):
    p = p or r.choice(list(PERSONAS)); k = topic or r.choice(list(T)); t = T[k]; o = r.choice(OPEN); i1, i2 = r.sample(t["is_"], 2); d = r.choice(t["does"]); a, b = r.sample(t["tip"], 2); j = t["subj"]
    shapes = [f"{j} is {i1} .", f"{j} is {i1} . it {d} .", f"i think {j} is {i1} . {a} .", f"{a} . it helps .", f"{a} . then {b} .", f"{j} {d} . {a} .", f"{j} is {i1} and {i2} .",
              f"some say {j} is {i1} . i say {a} .", f"my advice ? {a} .", f"{j} is {i1} . so {a} .", f"first {a} . {j} {d} .", f"did you know {j} {d} ? {a} .", f"{j} {d} . that is okay .", f"maybe {a} . {j} is {i1} .",
              f"if {j} is {i1} then i am {{adj}} .", f"i asked a {{pal}} about {j} . it said {a} ."]
    if k in FEEL: shapes += [f"you feel {k} ? {a} .", f"you feel {k} ? {j} is {i1} .", f"i feel {k} too . it {d} ."]
    s = r.choice(shapes)
    if r.random() < .30: s = o + " " + s
    if r.random() < .40: s = s + " " + r.choice(CLOSE[p])
    w = fill(s, r).split()
    return [f"<{p}>", f"<{k}>"] + w if len(w) <= 25 and w.count("first") < 2 and w.count("then") < 2 else answer(r, k, p)

# ---- things that happen in the tools: the pet says something about them
EVENTS = dict(
 yes=["yes . the {thing} agrees .","yes . go before you think again .","do it . small and now .","yes ! i asked the {pal} too .","a big yes . start with one step .","yes . you knew that already ."],
 nope=["no . not today .","no . your {tool} said no too .","skip it . rest is a plan .","no . and that is okay .","not yet . ask me again tomorrow .","no . eat {meal} and wait ."],
 done=["you did it ! one more small vote for you .","done . i am {feel} about it .","that counts . it all counts .","look at you . {adj} and done .","one less thing . one more win .","you kept the promise . the {pal} saw it ."],
 wet=["rain is coming . take the umbrella .","the sky is doing its dishes . bring a coat .","wet day . keep the {thing} dry .","umbrella first . then the door .","rain today . soup tonight ."],
 cold=["it is cold . wear the warm coat .","cold out there . put a hat on your {adj} head .","bring a coat . i will keep the {place} warm .","it is so cold my glow went stiff .","cold day . warm {meal} ."],
 hot=["it is hot . take water with you .","hot day . walk on the side with no sun .","so hot i am half soup .","drink water first . then go .","hot out there . find a tree and stay ."],
 clear=["good sky today . go and use it .","nothing falls from the sky today . i checked .","nice out there . take a slow walk .","clear day . no coat and no excuse ."],
 soon=["almost there . i am counting too .","it is close now . i can not sit still .","a few more sleeps . maybe pack a snack .","soon ! i told the {pal} already .","it is coming . enjoy the waiting part ."],
 lost=["i lost . i let you . i did not let you .","you win . i will be in the {place} .","good game . again ?","you read my mind . it was small ."],
)
def event(r, c=None, p=None):
    p = p or r.choice(list(PERSONAS)); c = c or r.choice(list(EVENTS)); w = fill(r.choice(EVENTS[c]), r)
    if r.random() < .35: w += " " + fill(r.choice(CLOSE[p]), r)
    a = w.split()
    if r.random() < .5: a = cross(r, a, [fill(x, r).split() for x in EVENTS[c]])
    return [f"<{p}>", f"<{c}>"] + a

def brain(r):
    x = r.random(); return adult(r) if x < .22 else event(r) if x < .34 else answer(r)

def vocab(kind="brain"):
    r = random.Random(1); seen = {}
    for _ in range(200000):
        for w in brain(r): seen[w] = seen.get(w, 0) + 1
    ctl = sorted(w for w in seen if w[0] == "<"); rest = sorted(w for w in seen if w[0] != "<")
    return ["<end>"] + ctl + rest

if __name__ == "__main__":
    r = random.Random(3); v = vocab(); print(len(v), "words, longest line", max(len(brain(r)) for _ in range(20000)))
    for _ in range(16): print("   ", " ".join(brain(r)))
