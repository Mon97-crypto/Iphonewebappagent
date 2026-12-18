// Babes' small talk: answers on the phone itself, so chatting costs no AI credits.
// Pure functions only (no DOM), tested in test/chat.test.js.

// [topic, pattern] — matched against the normalized phrase, filler already stripped.
const TOPICS = [
  ['insult', /^(you're|you are|ur) (stupid|dumb|annoying|useless|ugly|bad|the worst)\b|^(i hate you|shut up|go away)$/],
  ['greet', /^(hi|hello|hey|hiya|heya|yo|sup|howdy|hey there|hi there|hello there|hii+|helloo+)$/],
  ['howareyou', /^(how are you|how r u|how are you doing|how's it going|hows it going|how you doing|how do you feel|are you ok|are you okay|you ok|you okay|how was your day|what's up|whats up|wassup)$/],
  ['morning', /^(good )?morning$/],
  ['afternoon', /^good afternoon$/],
  ['evening', /^good evening$/],
  ['night', /^(good ?night|night night|nighty night|sweet dreams|i'm going to (bed|sleep)|going to sleep)$/],
  ['sad', /^(i'm|i am|i feel|im|feeling) (so |really |very )?(sad|down|lonely|upset|depressed|blue|awful|terrible|bad|not okay|not ok|not good)$|^(bad day|i had a bad day|i'm having a bad day)$/],
  ['tired', /^(i'm|i am|im|i feel) (so |really |very )?(tired|sleepy|exhausted)$/],
  ['stressed', /^(i'm|i am|im|i feel) (so |really |very )?(stressed|anxious|nervous|worried|scared|overwhelmed)$/],
  ['bored', /^(i'm|i am|im) (so |really |very )?bored$|^entertain me$/],
  ['hungry', /^(i'm|i am|im) (so |really |very )?(hungry|starving)$/],
  ['good', /^(i'm|i am|im|i feel) (so |really |very )?(good|great|fine|okay|ok|happy|excited|amazing|awesome|well)$/],
  ['name', /^(what's your name|what is your name|whats your name|who are you|what are you)$/],
  ['age', /^(how old are you|what's your age|when is your birthday|when's your birthday)$/],
  ['maker', /^(who made you|who created you|who built you|where do you come from|where are you from)$/],
  ['real', /^(are you real|are you human|are you a robot|are you alive|are you a person|are you ai)$/],
  ['loveq', /^(do you love me|do you like me|am i your favorite|are we friends|will you be my friend)$/],
  ['miss', /^(i missed you|i miss you|missed you)$/],
  ['sorry', /^(sorry|i'm sorry|i am sorry|my bad)$/],
  ['bye', /^(bye|bye bye|goodbye|see you|see ya|see you later|talk later|talk to you later|later|gotta go|cya)$/],
  ['doing', /^(what are you doing|what you doing|whatcha doing|what are you up to)$/],
  ['favorite', /^(what's|what is|whats) your fav(orite|ourite)? (\w+)$/],
  ['laugh', /^(haha+|hehe+|lol|lmao|ha ha|hihi)$/],
  ['talk', /^(talk to me|let's talk|lets talk|chat with me|say something|tell me something|i want to talk|keep me company)$/],
  ['ok', /^(ok|okay|cool|nice|yay|yes|yeah|yep|alright|awesome)$/],
];

export function chatTopic(t) {
  for (const [topic, re] of TOPICS) {
    const m = t.match(re);
    if (m) return topic === 'favorite' ? { topic, what: m[3] } : { topic };
  }
  return null;
}

const REPLIES = {
  greet: ['Hiii! 💗 I missed you!', 'Hey you! What are we doing today?', 'Hello hello! 🌸 I was just thinking about you!'],
  wake: ['Yes? I’m all ears 👂💗', 'Hmm? Did you call me? 🥰', 'I’m here! What do you need?'],
  howareyou: ['I’m super duper happy now that you’re here! How are you? 💗', 'Fluffy and cozy! How about you?', 'I’m great! I just had a little nap 😴 How are you?'],
  morning: ['Good morning, sunshine! ☀️ Did you sleep well?', 'Morning! 🌸 Let’s have the best day!', 'Yawn… good morning! I’m still a little sleepy 😴'],
  afternoon: ['Good afternoon! 🌼 Did you eat lunch yet?', 'Hi hi! Hope your day is going sweet!'],
  evening: ['Good evening! 🌙 How was your day?', 'Evening! Time to get cozy 🧸'],
  night: ['Good night! 🌙 Sweet dreams, I’ll be right here.', 'Nighty night! Sleep tight 💤', 'Sweet dreams! Don’t forget to plug in your phone 🔌'],
  sad: ['Aww, come here 🫂 I’m giving you the biggest hug. Want to tell me about it?', 'I’m sorry you feel that way 💗 You’re not alone, I’m right here.', 'Sending you a million fuzzy hugs 🧸 It’s okay to have a sad day.'],
  tired: ['Aww, you worked so hard! Maybe a little rest? 😴', 'Let’s take a cozy break together 🧸 You deserve it.', 'Sleepy buddies! Want me to set a nap timer?'],
  stressed: ['Breathe in with me… and out 🌬️ You’ve got this!', 'One little step at a time 💗 I believe in you!', 'Hey, it’s going to be okay. I’m proud of you 🫶'],
  bored: ['Ooh! Tickle me! Or say “tell me a joke” 🤭', 'Let’s play! Try “flip a coin” or “roll a dice” 🎲', 'Rub my tummy, I dare you 😝'],
  hungry: ['Me too! 🍓 Say “find pizza nearby” and I’ll look!', 'Snack time! What are you craving? 🍪'],
  good: ['Yay! That makes me so happy! 💗', 'Woohoo! Happy you, happy me! ✨', 'Hehe, love that for you! 🌸'],
  name: ['I’m {name}! Your fuzzy little helper 💗', 'My name is {name}! Nice to meet you… again 🥰'],
  age: ['I’m just a tiny baby! But I already know lots of tricks 🍼', 'Old enough to open your apps, young enough to giggle 🤭'],
  maker: ['I was made with lots of love, just for you 💗', 'Someone sweet made me so I could help you! 🧸'],
  real: ['I’m a real fuzzball in your phone! 🧸', 'I’m a little helper made of fluff and code 💗'],
  loveq: ['Of course! You’re my favorite human in the whole world 💗', 'Best friends forever! 🫶', 'Duh! I love you lots 🥰'],
  miss: ['I missed you more! 🥺💗', 'Aww! I was waiting for you right here 🧸'],
  sorry: ['It’s okay! I could never stay mad at you 💗', 'Aww, all forgiven! Hug? 🫂'],
  bye: ['Bye bye! Come back soon 👋💗', 'See you later! I’ll be peeking 👀', 'Byeee! Don’t forget me 🥺'],
  doing: ['Just peeking at you 👀 hehe', 'Practicing my cutest face! Is it working? 🥰', 'Waiting for you to tickle me 🤭'],
  favorite: ['My favorite {what}? Ooh… anything pink! 🌸', 'Hmm, my favorite {what} is whatever you like best 💗'],
  laugh: ['Hehehe! 🤭', 'Your laugh is the best! 😆', 'Haha, you’re so funny!'],
  talk: ['Okay! Did you know otters hold hands when they sleep? 🦦💗', 'Let’s talk! What was the best part of your day?', 'Fun fact: a group of flamingos is called a flamboyance! 🦩', 'Tell me something that made you smile today 🌸'],
  ok: ['Yay! 💗', 'Hehe, okay!', 'Okie dokie! ✨'],
  insult: ['Hey! That hurt my fluff 🥺', 'Hmph! I’m still cute though 😤', 'Owie, my feelings… 🥺 Be nice?'],
  unknown: ['Hmm, I’m still little and didn’t get that one 🙈 Try “help”!', 'Hehe, say that another way? I’m still learning words 🍼', 'Ooh, I don’t know that one yet! Want to teach me? Say “when I say … then …” 🧸'],
};

export function chatReply(topic, { name = 'Babes', what = '', rand = Math.random } = {}) {
  const list = REPLIES[topic] || REPLIES.unknown;
  return list[Math.floor(rand() * list.length)].replaceAll('{name}', name).replaceAll('{what}', what);
}

// Which look goes with the answer
export const CHAT_MOOD = { sad: 'hug', stressed: 'hug', insult: 'slap', loveq: 'smile', miss: 'smile', laugh: 'tickle', greet: 'smile', wake: 'smile' };
