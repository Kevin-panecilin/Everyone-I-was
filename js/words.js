// Everything the game says, in English and in Chinese. The English texts of the levels are in levels.js.
(function (G) {
const en = {
  begin: 'Begin', goon: 'Continue', levels: 'Levels', on: 'Sound on', off: 'Sound off', tag: 'A puzzle for one person, several times over', head: 'Best with sound',
  wait: 'Wait', undo: 'Undo', rest: 'Rest here', back: 'Take one back', keep: 'Leave as it was', hint: 'Hint', perform: 'Perform',
  next: 'Keep going', stage: 'To the open stage', all: 'Play the whole piece', some: 'Play all of it so far', hear: 'Hear it again', other: 'Another way through', stop: 'Stop', again: 'Play it again', save: 'Save as audio file', home: 'Back to the game', close: 'Close',
  recording: 'Recording…', failed: 'Not saved. Try again', tuning: 'Tuning the instruments…',
  box: 'Your music box', about: 'Each level you solve adds a passage, played by the instruments you choose.', written: (n, m) => ` ${n} of ${m} written.`,
  credits: 'Recordings of real instruments from <a href="https://github.com/sgossner/VSCO-2-CE">VSCO 2: Community Edition</a> and <a href="https://github.com/sgossner/VCSL">VCSL</a> by Versilian Studios, public domain (CC0). Typefaces: Bodoni Moda and Newsreader, Open Font License.',
  climb: 'Too high to climb back up.', ledge: 'From a ledge you can only go down.', stuck: 'This one can’t climb out. Let them rest here, and cross as the next you.', after: 'Whoever holds this gate came after you. Only those who came before can help.', shut: 'Closed. Someone has to be on the matching plate as you step through.', noway: 'There is no open way there from here.',
  bells: 'Together! The bell gate is open for good.', owe: t => `A promise. Someone has to hold this gate at step ${t}.`, oweBell: t => `A promise. The bells must have rung together by step ${t}.`,
  first: 'The gate is open. Rest here, and the next you begins.', second: 'The one before you repeats every step. The gate will open for you.', homeOwe: 'Home, on a promise. Rest here, then go and keep it.', homeNow: 'Home. Rest here, then bring the others.',
  more: ' Take one back, or choose someone below to walk again.', full: 'The stage is full. Perform it, or choose someone below to walk again.', nobody: t => `Nobody held the gate at step ${t}.`, drowned: t => `Nobody was in the water to cross over at step ${t}.`, notAll: 'Not everyone made it.', last: 'That was the last of you for now.',
  redo: n => `You are number ${n} again. The others repeat what they did.`, plays: n => `Number ${n} plays`, walk: 'Walk this one again', who: (n, k) => `Number ${n}, ${k}. Change instrument or walk again`,
  plan: 'Tell me the plan', thought: 'Just a thought', steps: 'Show the steps', hide: 'Hide the steps', follow: 'Follow the numbers. They count on everyone before you having walked theirs.',
  piece: 'A piece by all of you.', own: 'Your own piece.', golden: ' You found the golden note, so the harp woke up.', end: 'Every part of that music was you, walking toward something or holding it open for someone who had not arrived yet.', webgl: 'This game needs WebGL 2, which this browser does not offer.',
  long: { harp: 'Harp', glock: 'Glockenspiel', marimba: 'Marimba', violin: 'Plucked violins', cello: 'Plucked cellos', chime: 'Hand chimes' }, short: { harp: 'Harp', glock: 'Glock', marimba: 'Marimba', violin: 'Violins', cello: 'Cellos', chime: 'Chimes' }
};
const zh = {
  begin: '开始', goon: '继续', levels: '关卡', on: '声音开', off: '声音关', tag: '一个人的解谜，分成好几次走完', head: '戴上耳机更好听',
  wait: '等一步', undo: '退一步', rest: '在此停下', back: '收回一个', keep: '保持原样', hint: '提示', perform: '演奏',
  next: '继续走', stage: '去自由舞台', all: '听整首曲子', some: '听目前写成的', hear: '再听一次', other: '换一种走法', stop: '停止', again: '再放一遍', save: '存成音频文件', home: '回到游戏', close: '关闭',
  recording: '正在录制…', failed: '没有存成，再试一次', tuning: '正在调音…',
  box: '你的八音盒', about: '每解开一关，曲子就多一段，用你选的乐器演奏。', written: (n, m) => `已写成 ${n} / ${m} 段。`,
  credits: '全部是真实乐器的录音，来自 Versilian Studios 的 <a href="https://github.com/sgossner/VSCO-2-CE">VSCO 2: Community Edition</a> 和 <a href="https://github.com/sgossner/VCSL">VCSL</a>，公有领域（CC0）。英文字体：Bodoni Moda 和 Newsreader，Open Font License。',
  climb: '太高了，爬不回去。', ledge: '站在边沿上，只能往下跳。', stuck: '这一个你上不来了。让他留在这里，下一个你从他肩上过去。', after: '撑住这道门的人在你之后才来。只有先来的人能帮你。', shut: '门关着。你走进去的那一步，得有人站在同样记号的踏板上。', noway: '从这里走不到那边。',
  bells: '同时敲响了！钟门从此一直开着。', owe: t => `这是一个承诺：第 ${t} 步，必须有人撑住这道门。`, oweBell: t => `这是一个承诺：最迟第 ${t} 步，钟要同时敲响。`,
  first: '门开了。在这里停下，下一个你就会出发。', second: '上一个你会重复走过的每一步。门会为你打开。', homeOwe: '靠一个承诺到家了。在这里停下，再去兑现它。', homeNow: '到家了。在这里停下，再去带其他人回来。',
  more: '收回一个，或者在下面选一个人重走。', full: '舞台满了。演奏吧，或者在下面选一个人重走。', nobody: t => `第 ${t} 步没有人撑住门。`, drowned: t => `第 ${t} 步水里没有人可以踩着过去。`, notAll: '还有人没到家。', last: '这一关的人都走完了。',
  redo: n => `你又成了第 ${n} 个自己。其他人照旧走他们的。`, plays: n => `第 ${n} 个你演奏`, walk: '重走这一个', who: (n, k) => `第 ${n} 个，${k}。换乐器或重走`,
  plan: '告诉我怎么走', thought: '只要一点提示', steps: '显示每一步', hide: '收起步子', follow: '照着数字走。前提是前面的人也都照着走了。',
  piece: '所有的你，合奏的一首曲子。', own: '你自己的曲子。', golden: '你拿到了金色音符，竖琴醒了。', end: '这首曲子的每一个声部都是你：有时走向什么，有时替还没到的人撑着门。', webgl: '这个游戏需要 WebGL 2，这个浏览器不支持。',
  long: { harp: '竖琴', glock: '钟琴', marimba: '马林巴', violin: '小提琴拨奏', cello: '大提琴拨奏', chime: '手钟' }, short: { harp: '竖琴', glock: '钟琴', marimba: '马林巴', violin: '小提琴', cello: '大提琴', chime: '手钟' },
  // name, task, what is said at the end, and the two hints of every level
  level: [
    ['第一个你', '去那团金色的光里。有人站在圆形踏板上，门才会开。', '你到家了。还有一个你站在踏板上。', '只有圆形踏板上站着人，门才开着。', '第一个你：走下去站上踏板，停下。第二个你：直接走向那团光。'],
    ['需要你的时候', '两道门，只有一个你去开。看着步数，在需要你的那一刻赶到。金色音符可拿可不拿，它会叫醒竖琴。', '又到家了。还有一个你在第二道门前等着。', '一个你可以沿着上面的路，先后打开两道门。', '第一个你：经过圆形踏板，走到三角踏板停下。第二个你：走一步，等两步，每道门都会在你到的时候打开。'],
    ['溪流', '第一个走进水里的你上不来。但下一个你可以踩着他的肩膀过去。', '鞋没有湿。还有两个你站在水里。', '先下水的人留在那里，后来的人可以从他身上过去。', '第一个你停在第一段水里。第二个你过去，停在下一段水里。第三个你走回家。'],
    ['各守一处', '一个给水，一个给门，一个回家。', '已经走过四道门。还有六个你留在外面。', '数一数挡路的有什么：先是水，再是一道门，它的踏板在拐角后面。', '第一个你：下水。第二个你：过去，走到踏板上停下。第三个你：过去，在门前等一步。'],
    ['回去接他们', '从现在起，所有人都要回家。你也可以走进关着的门，但那是一个承诺：就在那一步，必须有人撑住它。', '你为他们开了门，因为他们为你开过门。谁也不是第一个。', '你们各自会经过对方需要的踏板。', '第一个你：上去，沿着上面的路，直接穿过三角门，承诺第 5 步有人撑住。第二个你：走下面，等一步，第 5 步正好站在三角踏板上。'],
    ['轮流', '两个人都要回家。开路，过去，再转身替对方撑住。', '谁也没有背着谁。你们只是不停地转身。', '过了门的人，可以在另一边把门撑开。', '第一个你：第 3 步在近处的圆踏板，第 6 步过门，第 9 步在三角踏板。第二个你：第 3 步过门，第 6 步在远处的圆踏板，第 9 步过下一道门，再撑住它。'],
    ['一个都不落下', '三个人都要回家。中间的门要两块踏板同时踩住。', '所有人都到家了。没有人被落下，你们才能真正开始合奏。', '两个人替第三个人打开中间，然后第三个人要打开两边。', '两个人：第 2 步站上两侧的踏板。第三个人第 2 步过中间的门，第 5 步站上方形踏板，另外两个人正好在那一步过两侧的门。'],
    ['同一拍', '两口钟。在同一步敲响，门就永远打开。早到不算。', '两个你，同一瞬间。', '两口钟离得不一样远，所以有一个人要晚点出发。', '两口钟都在第 3 步敲响。去近处的那个人先等一步。'],
    ['没有回头路', '可以从边沿跳下去，但再也爬不上来。跳之前，先把该做的做完。', '你们都跳了，两次门都开着。', '一个人走上面的路，另一个人立刻跳下去。', '上面的你：第 3 步经过圆踏板，第 6 步过远处的门。下面的你：第 4 步过圆形门，第 6 步站上三角踏板。'],
    ['两条路', '两条永远不相交的路。你们各自替对方打开下一道门。', '开门，走，开门，走。你写了一首二重奏。', '只要步子一样快，你们就会在对方需要的时候赶到。', '下面那条路到第一块踏板多一步。所以上面的你走出第一步之后等一步，后面谁也不用停。'],
    ['从高处来的三个人', '先敲钟，再跳下边沿，再踩踏板，再过两侧的门。三个人，没有回头路。', '这里的每一道门，都是由不需要它的人打开的。', '两口钟在第 3 步敲响。之后大家用一样的步子往下走。', '外侧两个人第 3 步敲钟，跳下去，第 6 步站上两侧踏板。中间的人等三步，第 6 步过双色门，第 8 步站上方形踏板。'],
    ['全体合奏', '四口钟，同一拍。最后几道门需要每一个人。四个你都要回家。', '四个你敲在同一拍上，一切都打开了。', '四口钟，四个你，都在第 4 步。然后两个人替另外两个人打开中间。', '第 4 步敲钟。两个人先走，第 11 步站上圆形和三角踏板。另外两个人第 12 步过双色门，其中一个第 13 步站上方形踏板，让前两个人跟上来。'],
    ['自由舞台', '没有门，也没有终点。每一格都是一个音：越往后、越往右就越高，停下来音就留着。你留在这里的，会加进整首曲子。', '', '', '']]
};
let lang = 'en';
const SAY = { set: l => { lang = l === 'zh' ? 'zh' : 'en' }, get lang() { return lang }, guess: () => (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en', t: (k, ...a) => { const v = (lang === 'zh' ? zh : en)[k]; return typeof v === 'function' ? v(...a) : v },
  // a level's name, task, farewell and hints
  level: (l, i) => lang === 'zh' ? { n: zh.level[i][0], s: zh.level[i][1], w: zh.level[i][2], hint: [zh.level[i][3], zh.level[i][4]] } : l, en, zh };
G.SAY = SAY;
})(typeof window === 'undefined' ? globalThis : window);
