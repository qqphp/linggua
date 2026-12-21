export const coffeeId='wlL-D7nxWt8'
const chatId='F5xVDGW_Jx4'
const storyId='KYzvJOgu23U'
export interface Line {
  start:number
  end:number
  en:string
  zh:string
  tip:string
}
export interface Lesson {
  video:string
  title:string
  intro:string
  lines:Line[]
}

function line(start:number,end:number,en:string,zh:string,tip:string):Line {
  return {start,end,en,zh,tip}
}

export const lessons:Lesson[]=[
  {video:coffeeId,title:'早安，来杯咖啡！',intro:'跟着博主打招呼，说说你想喝什么。',lines:[
    line(0,2.65,'Good morning.','早上好。','早上见面就说 Good morning。下午把 morning 换成 afternoon。'),
    line(13.7,18.65,'I want coffee.','我想喝咖啡。','I 是「我」，want 是「想要」。换成 tea，就能说 I want tea. 我想喝茶。'),
    line(55,58.2,'What do you think?','你觉得呢？','think 是「想、认为」。说完自己的想法，用整句问问对方的意见。')
  ]},
  {video:coffeeId,title:'在家喝咖啡',intro:'说说你在哪里，也聊聊自己喜欢做的事。',lines:[
    line(58.2,60.299,'At home.','在家。','别人问你在哪里，可以直接答 At home. 在学校则说 At school.'),
    line(60.299,67.199,'I am going to drink coffee at home.','我打算在家喝咖啡。','分成三段读。I am going to（我打算） / drink coffee（喝咖啡） / at home（在家）。'),
    line(67.199,74.099,'I like to drink coffee at home.','我喜欢在家喝咖啡。','I like to 后面接喜欢做的事。试试 I like to read. 我喜欢阅读。')
  ]},
  {video:coffeeId,title:'来看看我的家',intro:'邀请朋友跟你走，再向对方介绍一个地方。',lines:[
    line(159.12,161.6,'Come with me.','跟我来。','come 是「来」，with me 是「和我一起」。说慢一点，分成两段跟读。'),
    line(161.75,166,"Let's go upstairs.",'我们上楼吧。',"Let's 表示「咱们……吧」。把 upstairs 换成 outside，邀请对方一起出门。"),
    line(169.6,174.55,'This is my terrace.','这是我的露台。','This is my 是介绍自己东西的开头。换成 This is my room. 这是我的房间。')
  ]},
  {video:coffeeId,title:'聊聊今天的天气',intro:'抬头看看天空，试着用三句话描述天气。',lines:[
    line(192.292,197.192,'The sky is blue.','天空是蓝色的。','sky 是天空，blue 是蓝色。换个颜色试试 The sky is gray. 天空灰蒙蒙的。'),
    line(201.592,208.592,"Today it's not very sunny.",'今天阳光不太足。','not very 是「不太」。听听 sunny 的重音，试着说 not very hot（不太热）。'),
    line(210.292,215.592,'The sun is warm.','阳光很暖和。','sun 是太阳，warm 是暖和。摸摸杯子也可以说 The cup is warm.')
  ]},
  {video:coffeeId,title:'咖啡要加什么？',intro:'说清自己的口味，也学会表达不想喝什么。',lines:[
    line(283.994,292.794,'I make my coffee with lots of milk.','我做咖啡时会加很多奶。','with 在这里表示「加了」。点单时可以说 Coffee with milk, please. 请给我加奶的咖啡。'),
    line(292.794,297.794,'Lots of almond milk.','很多杏仁奶。','lots of 是「很多」，almond milk 是「杏仁奶」。试试 lots of water（很多水）。'),
    line(297.794,303.694,"I don't drink cow milk.",'我不喝牛奶。',"don't 表示「不」。也可以说 I don't drink coffee. 我不喝咖啡。")
  ]},
  {video:coffeeId,title:'步行去咖啡店',intro:'说说你怎么出门，为什么喜欢走路。',lines:[
    line(488.897,493.097,'I walk to the cafe.','我走路去咖啡店。','walk to 后接目的地。试试 I walk to school. 我走路去学校。'),
    line(493.097,498.397,'I like to walk.','我喜欢走路。','把 walk 换成 run 就能说 I like to run. 我喜欢跑步。'),
    line(510.75,516.1,'I can see the neighborhood.','我能看到周围的街区。','I can see 是「我能看见」。看看窗外，说 I can see the trees. 我能看见树。')
  ]},
  {video:coffeeId,title:'今天坐公交吗？',intro:'听懂出行选择，试着说出自己的决定。',lines:[
    line(546.197,552.397,'The bus is slow.','公交车很慢。','bus 是公交车。slow 表示慢，反过来，快是 fast。'),
    line(552.397,558.397,'Why is the bus slow?','公交车为什么这么慢？','why 是「为什么」。听听 is 在问句里移到了 the bus 前面。'),
    line(715.598,718.598,'I take the bus.','我坐公交车。','take the bus 表示「坐公交」。换成 I take the train. 我坐火车。')
  ]},
  {video:'demo',title:'在咖啡店点单',intro:'从问好到点单，学会用英语要一杯咖啡。',lines:[
    line(0,3.8,'Good morning! My name is Lily.','早上好！我叫莉莉。','早上见面说 Good morning。接着说 My name is，再把 Lily 换成你自己的名字。'),
    line(4,8.1,'I would like a cup of coffee.','我想要一杯咖啡。','I would like 是礼貌地说「我想要」。a cup of 是「一杯」，把 coffee 换成 tea 试试。'),
    line(8.3,11.9,'Can I have some milk, please?','请问可以加一点牛奶吗？','Can I have 是「可以给我……吗」。把 milk 换成 water，就可以要一点水。')
  ]},
  {video:chatId,title:'听懂店员的提问',intro:'听到店员提问，试着直接用英语回答。',lines:[
    line(502,504.2,'What size?','要多大的？','size 是尺寸。想要小杯，就说 Small, please.'),
    line(506.4,508.7,'Anything else?','还需要别的吗？','else 是「别的」。想说「不用了，谢谢」，就答 No, thank you.'),
    line(516,518.5,'Card or cash?','刷卡还是付现金？','or 是「还是」。选择其中一个，加上 please。试试 Card, please.')
  ]},
  {video:chatId,title:'第一次见面',intro:'打个招呼，介绍家乡，再把问题问回去。',lines:[
    line(551,552.7,'Nice to meet you.','很高兴认识你。','初次见面用这句。回应时在句末加 too，表示「我也是」。'),
    line(276.7,279.7,'Where are you from?','你来自哪里？',"from 是「来自」。试试回答 I'm from China. 我来自中国。"),
    line(582.95,586,'What about you?','你呢？','回答完再问对方，用这句就行。注意听 about 和 you 是怎么连起来的。')
  ]},
  {video:chatId,title:'出去吃晚餐',intro:'走进餐厅，听懂服务员在问什么。',lines:[
    line(711.1,712.7,'Good evening.','晚上好。','晚上见面用 evening。告别或要睡觉时才说 Good night. 晚安。'),
    line(712.6,715,'Table for one?','一位用餐吗？','for one 是「给一位」。两个人可以说 A table for two, please.'),
    line(729.8,732.7,'Are you ready to order?','可以点菜了吗？','ready 是「准备好」，order 在这里是点菜。还没选好可以说 Not yet. 还没有。')
  ]},
  {video:chatId,title:'约好明天见',intro:'邀请朋友，商量时间，再约好明天见。',lines:[
    line(793.8,796.2,'Want to come?','想一起来吗？','这是熟人之间的邀请。想去可以说 Sure! 当然！'),
    line(801.15,804.2,'What time works for you?','你什么时间方便？','what time 在问几点。可以试着提议 How about three? 三点怎么样？'),
    line(815.7,818.6,'See you tomorrow.','明天见。','tomorrow 是明天。换成 See you later. 就是「回头见」。')
  ]},
  {video:storyId,title:'收到漂亮的花',intro:'听博主讲一份礼物，学着称赞它。',lines:[
    line(64.95,69.3,'A friend of mine gave me these flowers.','一个朋友送了我这些花。','分三段听。A friend of mine（我的一个朋友） / gave me（送给我） / these flowers（这些花）。'),
    line(69.25,71.9,"They're so beautiful.",'它们真漂亮。',"They're 是 They are 的缩写。so 放在 beautiful 前，表示「这么、非常」。"),
    line(83.4,87.7,"Those aren't real flowers.",'那些不是真花。',"those 指远处的「那些」。aren't 是 are not 的缩写，表示「不是」。")
  ]},
  {video:storyId,title:'聊聊美好的回忆',intro:'听一段过去的故事，也说说自己的感受。',lines:[
    line(359.8,362.15,'Life was good.','那时生活很美好。','was 说的是过去。换成 Life is good. 就是在说现在。'),
    line(405.55,409,'It was so much fun.','那时候真好玩。','fun 表示有趣、好玩。想说这件事现在也很好玩，可以说 It is so much fun.'),
    line(587.8,589.55,'I was happy.','我当时很开心。','换成 I am happy. 就是「我现在很开心」。再把 happy 换成 excited（兴奋的）试试。')
  ]}
]

export const tasks=[
  {title:'听懂原声',hint:'看视频，听懂 3 句英语',xp:10},
  {title:'开口跟读',hint:'模仿语音语调，跟读 3 句',xp:10},
  {title:'听力小测',hint:'听英文，选出正确的中文意思',xp:15}
]

export interface Day { lesson:number; step:number; review?:number }
export type History=Record<string,Day>
export const complete=(day:Day)=>day.step===9+(day.review===undefined?0:1)

export function plan(history:History,date:string,hasCoffee:boolean):Day {
  if(history[date])return history[date]
  const days=Object.keys(history).filter(key=>key<date && complete(history[key])).sort()
  const index=days.length
  const order=lessons.map((_,i)=>i)
  if(!hasCoffee)order.unshift(...order.splice(lessons.findIndex(l=>l.video==='demo'),1))
  const previous=history[days.at(-1)!]
  const lesson=order[index%order.length]
  const review=previous && previous.lesson!==lesson ? previous.lesson : undefined
  return {lesson,step:0,review}
}

export function dateKey(date:Date) {
  return date.toLocaleDateString('sv-SE')
}
export function calendar(history:History,date:string,courseDays:Record<string,number>={}){
  const today=new Date(date+'T12:00:00')
  const offset=(n:number)=>{
    const d=new Date(today)
    d.setDate(d.getDate()+n)
    return dateKey(d)
  }
  const done=(key:string)=>!!courseDays[key] || (!!history[key] && complete(history[key]))
  let streak=0
  for(let i=done(date)?0:1;done(offset(-i));i++)streak++
  const week=Array.from('一二三四五六日',(label,i)=>{
    const key=offset(i-(today.getDay()+6)%7)
    return {label,key,done:done(key)}
  })
  let xp=Object.values(courseDays).reduce((sum,x)=>sum+x,0)
  for(const day of Object.values(history)){
    if(day.step>=3)xp+=tasks[0].xp
    if(day.step>=6)xp+=tasks[1].xp
    if(complete(day))xp+=tasks[2].xp
  }
  return {week,streak,xp}
}
