// 每课只练一个写法。综合题把结构提示留到学生主动求助时再展示。
export const coaching:Record<string,[frame:string,revision:string]>={
  'A0/hello':['大写开头 → 其余字母小写 → 感叹号','两个小写的 l 紧挨在一起。还要记得把开头的 H 写成大写。'],
  'A0/name':['I（我）+ am（是）+ 名字','I 永远大写。换成你的名字时，名字的首字母也要大写。'],
  'A0/mood':['I am + 感受','把 happy 换成 tired 就能从「开心」改成「累」。中间的 am 不能漏。'],
  'A0/friend':['This（这）+ is（是）+ 名字','介绍身边的人用 This is。换成介绍自己时，开头改成 I am。'],
  'A0/home':['I am + from（来自）+ 地名','地名首字母大写。写成 I’m 时，用撇号代替 a。'],
  'A0/meet':['问候！→ I am + 名字。','第一句结束后留一个空格。第二句介绍的是自己，用 I 开头。'],
  'A0/drinks':['饮品名 + 逗号 + please','逗号前不留空格，后面空一格再写 please。'],
  'A0/likes':['I + do not（不）+ like + 饮品','把 do not 缩成 don’t，撇号放在 n 和 t 之间。'],
  'A0/milk':['饮品 + with（加）+ 配料，最后写 please','with milk 紧跟在饮品后面。把 with 换成 without 就变成不加奶。'],
  'A0/cakes':['数量 + 蛋糕 + 礼貌用语','一个写 one cake，超过一个就在 cake 后加 s。'],
  'A0/thanks':['先表示拒绝，再道谢','No 后面用逗号隔开。thank you 是两个词。'],
  'A0/order':['饮品 + and（和）+ 数量与食物 + 礼貌用语','从 and 两边分别读一遍，看看店员能否分清饮品和食物数量。'],
  'A0/place':['I am + at（在）+ 地点','写「在学校」可以直接把 school 接在 at 后面。'],
  'A0/time':['It is + 数字 + o’clock（整点）','It’s 和 o’clock 里都有撇号。写整点时不必再加 at。'],
  'A0/breakfast':['I + 动作 + at（在）+ 时间','看钟表说现在几点用 It’s。写自己几点做什么，用 I 开头，时间前加 at。'],
  'A0/travel':['I + 动作 + to（去）+ 目的地','去学校用 to school，已经在学校用 at school。'],
  'A0/reading':['I + 动作 + at + 地点','先读前两个词，看看能否听出谁做什么。再读 at 后面的地点。'],
  'A0/routine':['第一件事 + 时间。→ Then + 第二件事 + 地点。','第二句用大写的 Then 开头，后面还要写清谁在做这件事。'],
  'A0/invite':['Let’s（我们一起）+ go to + 地点','这次提议去的地方是 the cafe。检查 cafe 前面有没有 the。'],
  'A0/when':['Let’s + meet（见面）+ 日期','today、tomorrow 前面直接接 meet，中间不用 at。'],
  'A0/can':['I + can（能）+ 动作 + 日期','can 后面直接写 come，中间不加 to。'],
  'A0/meetup':['Let’s meet + at 地点 + at 时间','两个 at 各有作用。第一个回答「哪里」，第二个回答「几点」。'],
  'A0/weather':['结果 + because（因为）+ 原因','because 后要说明谁怎么了。说「我累了」时也要写出 I 和 am。'],
  'A0/message':['道歉和说明。→ 新的提议 + 地点 + 日期。','第一句里少了否定就会变成能来。再看一眼第二句，地点和日期都清楚吗？'],

  'A1/morning':['I want …（我想要）+ 饮品','想写「一杯」时，在饮品名前面加 a cup of。你选了自己想喝的饮品吗？'],
  'A1/clothes':['My + 一件衣服 + is + 颜色或触感','想象读者摸不到这件衣服。哪个词能帮他想象它的样子或触感？'],
  'A1/terrace':['My favorite place is …（我最喜欢的地方是……）','读一遍 is 后面的部分。写的是具体地点吗？写公园可以用 the park。'],
  'A1/sky':['It is + 描述天气的词 + today','warm 表示温暖，sunny 表示晴朗。你的词跟窗外的天气一致吗？'],
  'A1/milk':['No + 不要的配料，或 Extra + 想多加的配料','站在店员的角度读一下，能分清你要多加还是去掉吗？最后可加 please。'],
  'A1/taxi':['Please stop + near（在附近）+ 地标','司机能在路上认出这个地方吗？试着把 here 换成一个具体地标。'],
  'A1/size':['A + 大小 + 饮品名，再加 please','small 或 large 放在饮品前。读者能同时知道你要什么、要多大杯吗？'],
  'A1/table':['A table for …（几位）→ I’d like …（我想点）','用句号分开两件事。第一句能看出人数，第二句能看出饮品吗？'],
  'A1/bill':['先点一样东西 → 再补充一个要求','请像店员那样复述订单。第二句的要求能用在第一句的东西上吗？'],

  'A2/airport':['I’ll + 托运动作和物品 + and + 随身携带的动作和物品','分别圈出 check 和 take 后面的物品。同行人能分清哪件要留在身边吗？'],
  'A2/gate':['at + 集合地点 → by + 最晚到达时间','before ten 表示十点前，by ten 表示最迟十点。你要提醒的是哪一个？'],
  'A2/hotel':['It’s under …（用谁的名字）→ Could I have …?（提出要求）','前台能根据第一句查到预订吗？再确认第二句是一项具体请求。'],
  'A2/checkout':['Breakfast ends at … → Please check out by …','两处时间分别对应什么？把每个时间和前面的动作连起来再读一遍。'],
  'A2/subway':['Take line … → get off after … stops','核对线路号码和站数的位置。坐一站用 one stop，多站用 stops。'],
  'A2/pay':['pay by …（付款方式）→ Where can I …?（问地点）','第二句要问取餐地点。用 Where 开头时，can 放在 I 的前面。'],
  'A2/tour':['Let’s meet at …（地点）→ leave in …（多久后出发）','at ten 是十点，in ten minutes 是十分钟后。朋友能算出出发时间吗？'],
  'A2/beach':['明天的安排 → If + 条件，we can + 备选活动','读一遍 if 后面的条件。写明天下雨时，可以用 If it rains。'],
  'A2/security':['丢了什么 → 现在的位置 → 具体请求','对方拿到这条消息，知道该带什么、去哪里、帮你做什么吗？'],

  'B1/commute':['I used to … → now … → when …','给出改变的原因后，补上一个仍会沿用旧习惯的具体情境。'],
  'B1/flowers':['At first I thought … → Then I noticed …','第二句里的哪个细节推翻了第一印象？试着写出画面里真正看得见的东西。'],
  'B1/winter':['时间与人物 → 连续动作 → 感受','找出叙述往事的几个动词，检查过去式。能用一个动作让读者感受到当时的心情吗？'],
  'B1/moving':['I assumed … → 时间线索 → I realized …','读者能找到你改变看法的那一刻吗？在两种认识之间加一个具体事件。'],
  'B1/uniform':['Both … → I prefer … because …','如果删去 because 后面的理由，读者会失去什么信息？理由应当能解释你的选择。'],
  'B1/nerves':['I’m worried because … → Could you …?','把笼统的 help me 换成对方马上能做到的一个动作。'],
  'B1/comments':['I missed the part about … → Could you …?','对方能定位到那句话吗？加一个关键词，再明确希望对方重说还是解释。'],
  'B1/directions':['比较耗时 → so 引出建议 → 描述最后一段路线','试着只看最后一句走一遍。从哪儿出发，在哪个地标转弯？'],
  'B1/belong':['共同的困难 → while 对比细节 → I’d suggest …','建议回应了两人的共同困难吗？用 suggest 后接动词时可用 -ing 形式。'],

  'B2/childhood':['过去与现在 → 具体场景 → Perhaps …','最后一句能为同一个现象提出不同解释吗？把尚未证实的判断写得更谨慎。'],
  'B2/accent':['I’d focus on … → 误解的经过 → 可以尝试的办法','例子中哪条信息被听错了？说明它为什么值得优先练。'],
  'B2/shadowing':['具体收获 → although 引出局限 → 下次尝试','下一次练习能直接针对这处局限吗？补一个能观察到的结果。'],
  'B2/network':['时间成本 → 对团队的价值 → Let’s …','把“少做一点”改成明确的频率或时长，同时说明保留了哪项价值。'],
  'B2/motivation':['承认合理之处 → Still, … → 重新界定结论','反例推翻的是哪一个过强的词？试着把 always 或 must 换成更准确的范围。'],
  'B2/pets':['People assume … → Actually, … → 现实限制','把事实写得具体，再看限制如何影响你接下来的选择。'],
  'B2/spread':['推荐 → both … and … → If you find …, try …','两种用法是否清楚可行？最后的办法能解决对方提出的那个顾虑吗？'],
  'B2/hourly':['已知费率 → My estimate … → Could you confirm …?','检查每个数字旁的单位和来源。收件人知道你还需要确认哪一个条件吗？'],
  'B2/correction':['顾虑 → 观察到的变化 → only when 限定规则','把“参与变多”和“准确度提高”分开。哪些结论有观察依据，哪些还不能确定？'],

  'C1/register':['编辑选择 → 一个措辞实例 → 保留留白的条件','你建议调整的是用词还是节奏？标出一句能帮助听众又能保住幽默感的追问。'],
  'C1/group':['字面含义 → 语境推断 → 停顿时的追问','把确实听到的话与自己推测的背景分开。追问是否给对方留下简短回答的余地？'],
  'C1/captions':['定位困难 → 声音分支 → 语境分支','用两种失败情况分别走一遍流程。每条路径都有具体操作和检查结果的方法吗？'],
  'C1/accents':['固定任务 → 逐次更换说话人 → 用陌生声音检验','前后测除声音外还变了什么？尽量让任务难度和评价标准保持一致。'],
  'C1/adults':['具体物件 → 它象征的变化 → 在第二个场景中呼应','两种场景中物件的意义如何对应？删掉抽象结论，看读者能否从细节中自行理解。'],
  'C1/concerts':['共同立场 → 双方分歧与让步 → 商定的试验','把带立场的断言归到具体发言人。下一步是否能用事实检验双方的预期？'],
  'C1/tradeoff':['选择 → That assumes … → If …, I’d …','换掉一个前提，其他条件保持不变。读者能看出你为什么会重新权衡吗？'],
  'C1/belief':['两段回忆 → 证据支持的推论 → 未知与追问','标出两人都没说过的内容。把没有证据的结论改成一个开放问题。'],
  'C1/evidence':['讨论对象 → 分别转述顾虑 → 留给当事人的问题','检查转述中的确定程度。受访者能否自然地给出与你预期完全不同的解释？']
}

// Fixed beginner prompts have a few checkable features. Open writing remains self-assessed.
const intent:[RegExp,string][]=[
  [/^(?:hi|hey|hello|good (?:morning|evening|afternoon))[,! ]+\s*(?!hi\b|hello\b|hey\b)[a-z]+/i,'先写问候语，后面加上同学的名字。'],
  [/^(?:i am|i'm|my name is|my name's|call me) [a-z]+/i,'用一句话介绍你的名字。'],
  [/\b(?:friend|classmate|buddy)\b/i,'说明你在介绍哪位朋友。'],
  [/\b(?:feel|feeling|happy|sad|tired|fine|excited|great|good|bad|nervous|angry|okay|ok|bored|hungry|sleepy|busy|well)\b/i,'补上描述心情或感受的词。'],
  [/\b(?:from|hometown|born in|grew up in)\b/i,'写出来自哪里。'],
  [/\bcups?\b/i,'你需要几只杯子？'],
  [/\b(?:tea|coffee|milk|water|juice|latte|cocoa|soda|cola|lemonade)\b/i,'告诉对方想喝哪种饮品。'],
  [/\b(?:rolls?|bread|buns?)\b/i,'写出想要的面包和数量。'],
  [/\b(?:how much|cost|price)\b/i,'尝试问价，例如 How much …?'],
  [/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight|\d+)\b/i,'加上具体的时间。'],
  [/\bschool\b/i,'告诉朋友怎样去学校。'],
  [/\bpark\b/i,'写清约在公园以及碰面时间。'],
  [/\b[a-z](?:[- .][a-z]){1,}\b/i,'试着用连字符逐个拼出姓氏，例如 L-I。'],
  [/555[- ]?0100/,'请只用题目里的练习号码 555-0100。'],
  [/\b(?:mother|father|sister|brother|son|daughter|cousin|parent|grand\w+|aunt|uncle|dad|mom|mum|wife|husband)\b/i,'先介绍一位家人，再说说对方的爱好。'],
  [/\b(?:get up|wake|rise|morning)\b/i,'补上平日起床的时间。'],
  [/\b(?:apple|banana|orange|kiwi|grape|pear|peach|berr|mango|cherr|melon|lemon|plum|fruit)/i,'写出两种水果和需要的数量。'],
  [/\b(?:drink|water|juice|tea|milk|coffee|soda|cola|beer|wine|lemonade)/i,'别忘了写出想要的饮料。'],
  [/\b(?:sizes?|medium|small|large|xs|s|m|l|xl|xxl|\d+)\b/i,'补上你需要的尺码。'],
  [/\b(?:station|terminal|stop)\b/i,'告诉对方你想去哪一个车站。'],
  [/\b(?:tickets?|seats?|fare|pass)\b/i,'告诉售票员要买几张票。'],
  [/\b(?:sat|saturday)s?\b/i,'问一下图书馆周六是否开放。'],
  [/\b(?:with|together|friend|partner|family)\b/i,'说说你常和谁一起做这件事。'],
  [/\b(?:yes|sure|great|sounds|love|see you|okay|ok|count me in)\b/i,'记得写第二条消息，接受邀请并确认时间。'],
  [/\bwindow\w*\b/i,'记得询问是否有靠窗的位置。'],
  [/\b(?:nights?|stay|check out)\b/i,'告诉前台你打算住几晚。'],
  [/\b(?:platform|track|gate)\b/i,'说明原站台和新站台的变化。'],
  [/\b(?:bag\w*|luggage|suitcase\w*|backpack|carry-on|check in)\b/i,'补上托运或随身携带的物品。'],
  [/\b(?:sorry|apolog\w+|forgive|regret)\b/i,'先为临时改约道歉。'],
  [/\b(?:headphones?|ear\w+|buds?|sound|side|left|right|audio)\b/i,'告诉客服是哪一边的耳机有问题。'],
  [/\b(?:bag|backpack|suitcase|purse|satchel|handbag|rucksack|tote)\b/i,'描述丢失的包，方便对方寻找。'],
  [/\b(?:appointment|see|book|doctor|available|visit|come in)\b/i,'说明你想预约，并给出可选时间。'],
  [/\b(?:repair|fix|broken|broke|leak\w*|work\w*|problem|wrong|help|send|check|stopped)\b/i,'说明故障，或明确请求房东报修。'],
  [/\b(?:leave|instead|if|otherwise|alternatively|or)\b/i,'如果无法按时配送，可以怎么办？'],
  [/\b(?:with|together|we|our|friend\w*|family)\b/i,'回忆一下当时是和谁出行的。'],
  [/\b(?:rain\w*|weather|wet|storm\w*)\b/i,'记得为下雨准备另一个方案。']
]
export function intentTip(id:string,draft:string){
  const rule=id.startsWith('life-')?intent[Number(id.slice(5))-1]:undefined
  return rule && !rule[0].test(draft.trim().replaceAll('’',"'"))?rule[1]:''
}

export function wordCount(text:string){
  return text.match(/\p{Script=Latin}+(?:['’-]\p{Script=Latin}+)*/gu)?.length || 0
}

export function spellingTip(text:string,target:string){
  const typed=text.trim().replace(/[.,!?，。！？]+$/,'').toLowerCase()
  const expected=target.replace(/[.!?]+$/,'').toLowerCase()
  if(!/^[a-z]+$/.test(expected) || typed===expected)return ''
  const i=[...expected].findIndex((letter,index)=>typed[index]!==letter)
  if(i<0)return '前 '+expected.length+' 个字母都对了。看看末尾是不是多写了内容？'
  return (i?'前 '+i+' 个字母都对了。':'')+'再看看第 '+(i+1)+' 个字母，应该是 '+target[i]+'。'
}

export function formatTip(text:string){
  const draft=text.trim()
  if(/[，。！？；：]/.test(draft))return '试着把中文标点换成英文标点。'
  if(/(^|[.!?]\s+)[a-z]/.test(draft))return '检查一下句首字母，通常要大写。'
  if(/\bi\b/.test(draft))return '表示「我」的 I 在句子中间也要大写。'
  if(!/[.!?][”’"')]*$/.test(draft))return '如果写完了，看看句末是否需要句号、问号或感叹号。'
  return ''
}
