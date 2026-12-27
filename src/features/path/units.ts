export const units = [
  {name:'初次见面',goal:'打招呼，介绍自己和朋友',project:'给新同学留言。打个招呼，写出你的名字和家乡。',example:"Hello! I'm Lily. I'm from China.",check:'名字和地名的首字母大写了吗？说家乡时用上 from 了吗？'},
  {name:'在咖啡店',goal:'表达喜好，点饮料和食物',project:'给店员写一张点单条。选一种饮品，说明是否加奶，再点一两个小蛋糕。',example:'Coffee with milk and two cakes, please.',check:'with 和 without 选对了吗？两个蛋糕的 cakes 有 s 吗？'},
  {name:'我的一天',goal:'说清地点、时间和日常安排',project:'用两三句介绍你的早晨。写清几点吃饭，之后去哪里或做什么。',example:'I eat breakfast at seven. Then I walk to school.',check:'时间前有 at 吗？能用 Then 把两个动作连起来吗？'},
  {name:'周末有约',goal:'提出邀请，确认时间地点，写一条短消息',project:'朋友今天约你去公园。回一条消息，解释不能来的原因，再约明天见。',example:"Sorry, I can't come today because I'm tired. Let's meet at the park tomorrow at eight.",check:'because 后有完整的理由吗？对方看完能知道明天几点、在哪儿见吗？'}
]
export const skills = ['听力','口语','阅读','写作']
export const unitSize=6

type Example = [english:string,chinese:string]
export interface Topic {
  id:string
  title:string
  intro:string
  models:[Example,Example]
  tip:string
  speak:[prompt:string,model:number]
  read:[passage:string,question:string,answer:string,other:string,why:string]
  write:[prompt:string,answer:string,...variants:string[]]
}

// 每单元最后一课换情境综合运用，先尝试再看例句。
export const topics:Topic[]=[
  {
    id:'hello',title:'见面说你好',intro:'听懂问候和告别，写出第一个英文单词。',
    models:[['Hello!','你好！'],['Goodbye!','再见！']],
    tip:'Hello 用在见面时，重读后半段 lo。英语从左往右读，Hello 里的大写 H 和小写 h 是同一个字母。',
    speak:['刚见到新同学，用英语打声招呼。',0],
    read:['Hello, Lily!','这句话用在什么时候？','刚见面时','分别时','逗号后是对方的名字莉莉。Hello 表示问好。'],
    write:['刚见面，写下刚学的「你好」（H 开头，5 个字母）。','Hello!']
  },{
    id:'name',title:'告诉别人你的名字',intro:'听出名字，用 I am 介绍自己。',
    models:[['I am Lily.','我是莉莉。'],['I am Ben.','我是本。']],
    tip:'I 是「我」，永远大写。am 在这里是「是」。词与词之间留空格。I am 也能连起来写成 I’m。',
    speak:['假设你叫本，先介绍自己，再换成自己的名字。',1],
    read:['Hello! I am Lily.','说话的人是谁？','莉莉','本','I am 后面的 Lily 是说话人的名字。'],
    write:['用 I am 写「我是本」。本的英文名是 Ben。','I am Ben.',"I'm Ben."]
  },{
    id:'mood',title:'说说你的心情',intro:'听懂两种感受，告诉朋友你现在的状态。',
    models:[['I am happy.','我很开心。'],['I am tired.','我累了。']],
    tip:'I am 后面也可以放感受。happy 是开心的，tired 是累的。说时突出最后一个词。',
    speak:['朋友问你今天怎么样。告诉他你很开心。',0],
    read:['Hello, Ben! I am tired.','这条消息说了什么？','发消息的人累了','本很开心','Ben 是被称呼的人，I 才是感到 tired 的人。'],
    write:['用 I am 写「我累了」。','I am tired.',"I'm tired."]
  },{
    id:'friend',title:'介绍一位朋友',intro:'区分自己和别人，向新同学介绍朋友。',
    models:[['This is Ben.','这是本。'],['This is my friend.','这是我的朋友。']],
    tip:'this 是「这」，my 是「我的」，friend 是「朋友」。介绍别人用 This is，介绍自己用 I am。',
    speak:['本就站在旁边，向别人介绍他。',0],
    read:['I am Ben. This is my friend Lily.','本的朋友叫什么？','莉莉','本','第一句介绍自己，my friend 后面跟朋友的名字 Lily。'],
    write:['用 This is 介绍莉莉（Lily）。','This is Lily.']
  },{
    id:'home',title:'说出家乡',intro:'说自己来自哪里，也能问对方同样的问题。',
    models:[["I'm from China.",'我来自中国。'],['Where are you from?','你来自哪里？']],
    tip:'from 指来源，China 是中国。where 问地点，you 是「你」。问句末尾加问号。',
    speak:['有人问你来自哪里，回答「我来自中国」。',0],
    read:["Hello! I'm Lily. I'm from China. Where are you from?",'莉莉最后想知道什么？','你的家乡','你的名字','Where 和 from 放在一起是在问来自哪里。'],
    write:['用 from 写「我来自中国」。',"I'm from China.",'I am from China.']
  },{
    id:'meet',title:'给新朋友打招呼',intro:'综合练习 · 读一条自我介绍，写两句话回应。',
    models:[["Hello! I'm Ben.",'你好！我是本。'],["Goodbye, Ben!",'再见，本！']],
    tip:'称呼对方时直接说名字，介绍自己时名字前要有 I am 或 I’m。用句号或感叹号隔开两句话。',
    speak:['你叫本。先问好，再介绍自己的名字。',0],
    read:["Hello! I'm Lily. I'm from China. This is my friend Ben.",'谁明确说自己来自中国？','莉莉','本','前两处 I 都是莉莉。最后一句才提到本。'],
    write:['用 Hello 问好，再用 I am 介绍自己叫莉莉（Lily）。','Hello! I am Lily.',"Hello! I'm Lily."]
  },{
    id:'drinks',title:'选一杯饮料',intro:'听出茶和咖啡，用 please 礼貌点单。',
    models:[['Tea, please.','请给我茶。'],['Coffee, please.','请给我咖啡。']],
    tip:'茶是 tea，咖啡是 coffee。在柜台说饮品名，再加 please，语气更客气。',
    speak:['你在柜台点一杯茶，记得说「请」。',0],
    read:['Ben: Tea, please.\nLily: Coffee, please.','莉莉点了什么？','咖啡','茶','冒号前是说话的人。Lily 说的是 Coffee。'],
    write:['用饮品名加 please 点咖啡。','Coffee, please.']
  },{
    id:'likes',title:'聊聊喜欢的饮品',intro:'用肯定和否定说清口味。',
    models:[['I like tea.','我喜欢茶。'],["I don't like tea.",'我不喜欢茶。']],
    tip:'like 是「喜欢」。在 like 前加 don’t 就变成「不喜欢」。听清 don’t，不要只听饮品名。',
    speak:['朋友想给你泡茶，告诉他你不喜欢茶。',1],
    read:["I like coffee. I don't like tea.",'哪一种是我喜欢的？','咖啡','茶','第一句 like 是喜欢，第二句 don’t like 是否定。'],
    write:['用 like 写「我不喜欢咖啡」。',"I don't like coffee.",'I do not like coffee.']
  },{
    id:'milk',title:'要不要加奶',intro:'听出 with 和 without 的差别。',
    models:[['Tea with milk, please.','请给我加奶的茶。'],['Tea without milk, please.','请给我不加奶的茶。']],
    tip:'milk 是牛奶。with 表示带有，without 表示没有，注意听后面的 out。',
    speak:['点一杯不加奶的茶。',1],
    read:['Lily: Coffee with milk, please.\nBen: Tea without milk, please.','谁的饮料要加奶？','莉莉的','本的','Lily 用 with，Ben 用 without。'],
    write:['用 with 和 please 点加奶的咖啡。','Coffee with milk, please.']
  },{
    id:'cakes',title:'买一块还是两块',intro:'听懂数量，用单复数点小蛋糕。',
    models:[['One cake, please.','请给我一个小蛋糕。'],['Two cakes, please.','请给我两个小蛋糕。']],
    tip:'one 是一，two 是二。一个 cake，两个 cakes。注意末尾多出来的 s。',
    speak:['你和朋友各要一个小蛋糕。一起点两个。',1],
    read:['Ben: One cake, please.\nLily: Two cakes, please.','本要几个小蛋糕？','一个','两个','Ben 说 one，Lily 才说 two。'],
    write:['用英文单词和 please 点两个小蛋糕。','Two cakes, please.']
  },{
    id:'thanks',title:'回应店员的询问',intro:'礼貌地接受或婉拒。',
    models:[['Yes, please.','好的，请给我。'],['No, thank you.','不用了，谢谢。']],
    tip:'yes 表示接受，no 表示拒绝。thank you 是「谢谢」。对方递来东西时，可用这两句话回应。',
    speak:['店员问你要不要再来点茶，礼貌拒绝。',1],
    read:['Lily: Milk?\nBen: Yes, please.\nLily: Cake?\nBen: No, thank you.','本接受了什么？','牛奶','蛋糕','Milk 后回答 Yes，Cake 后回答 No。'],
    write:['用 no 和 thank you 写「不用了，谢谢」。','No, thank you.','No, thanks.']
  },{
    id:'order',title:'替朋友点单',intro:'综合练习 · 看懂口味要求，写一份订单。',
    models:[['Tea and one cake, please.','请给我茶和一个蛋糕。'],['Coffee and two cakes, please.','请给我咖啡和两个蛋糕。']],
    tip:'and 是「和」，把两样东西放在一起。先说饮品再说食物，最后加 please。',
    speak:['你想要茶和一个小蛋糕，合在一句话里点单。',0],
    read:["I like tea with milk. I don't like coffee. Two cakes, please.",'应该买什么？','加奶的茶和两个蛋糕','咖啡和一个蛋糕','注意 with milk、don’t 和 two 这三处信息。'],
    write:['先写茶，再用 and 加上两个小蛋糕，最后加 please。','Tea and two cakes, please.','Tea and 2 cakes, please.']
  },{
    id:'place',title:'告诉朋友你在哪儿',intro:'用 at 说明自己在家还是在学校。',
    models:[["I'm at home.",'我在家。'],["I'm at school.",'我在学校。']],
    tip:'home 是家，school 是学校。at 后面接地点。I’m at 读起来很紧，注意听最后的地点。',
    speak:['朋友来电。告诉他你现在在家。',0],
    read:["Ben: I'm at home.\nLily: I'm at school.",'谁在学校？','莉莉','本','第二行的 school 是学校，home 是家。'],
    write:['用 at 写「我在学校」。',"I'm at school.",'I am at school.']
  },{
    id:'time',title:'说出整点时间',intro:'分辨七点和八点，回答现在几点。',
    models:[["It's seven o'clock.",'现在七点。'],["It's eight o'clock.",'现在八点。']],
    tip:'It’s 是 It is 的缩写。seven 是七，eight 是八，o’clock 表示整点。',
    speak:['看见钟上指着 7:00，告诉朋友现在几点。',0],
    read:["It's eight o'clock. I'm at school.",'我几点在学校？','八点','七点','eight 表示八。第二句说明地点。'],
    write:['用 It’s、英文数字和 o’clock 写「现在八点」。',"It's eight o'clock.","It is eight o'clock."]
  },{
    id:'breakfast',title:'说说早餐时间',intro:'把动作和时间放在一句话里。',
    models:[['I eat at seven.','我七点吃饭。'],['I eat at eight.','我八点吃饭。']],
    tip:'eat 是吃。at 也能表示「在几点」。说完 I eat，接上 at 和数字。',
    speak:['你每天七点吃饭，告诉朋友这个习惯。',0],
    read:['Ben: I eat at seven.\nLily: I eat at eight.','谁吃得更早？','本','莉莉','七点比八点早，Ben 说的是 seven。'],
    write:['用 eat 和英文数字写「我八点吃饭」。','I eat at eight.','I eat at eight o’clock.']
  },{
    id:'travel',title:'怎么去学校',intro:'说自己走路还是坐公交。',
    models:[['I walk to school.','我走路去学校。'],['I take the bus to school.','我坐公交车去学校。']],
    tip:'walk 是步行，take the bus 表示乘公交。to 后面是目的地，比较 at school「在学校」。',
    speak:['告诉同学你乘公交车去学校。',1],
    read:['I eat at seven. I walk to school at eight.','我八点做什么？','走路去学校','吃饭','第二句末尾的 at eight 修饰 walk to school。'],
    write:['用 walk 写「我走路去学校」。','I walk to school.']
  },{
    id:'reading',title:'放学后做什么',intro:'说自己在哪里看书或玩耍。',
    models:[['I read at home.','我在家看书。'],['I play at home.','我在家玩。']],
    tip:'read 是阅读，play 是玩。先说做什么，再说在哪里。这里 read 和 tea 中的 ea 发音相同。',
    speak:['告诉朋友你在家看书。',0],
    read:['I play at school. I read at home.','我在哪里玩？','学校','家里','play 后面是 at school，read 后面才是 at home。'],
    write:['用 read 和 at 写「我在学校看书」。','I read at school.']
  },{
    id:'routine',title:'写下早晨的安排',intro:'综合练习 · 理清先后顺序，写两句日常安排。',
    models:[['I eat at seven. Then I walk to school.','我七点吃饭，然后走路去学校。'],['I eat at eight. Then I read at home.','我八点吃饭，然后在家看书。']],
    tip:'then 是「然后」。将两件事按顺序写成两句，第二句开头的 Then 要大写。',
    speak:['先说七点吃饭，再说走路去学校，用 then 衔接。',0],
    read:['I eat at home at seven. Then I take the bus to school at eight. I read at school.','吃饭后我怎么去学校？','乘公交','步行','Then 引出下一步。take the bus 表示乘公交。'],
    write:['用两句写「我七点吃饭。然后我在家看书。」第二句用 Then 开头。','I eat at seven. Then I read at home.']
  },{
    id:'invite',title:'邀请朋友出门',intro:'用 Let’s 提议去公园或咖啡店。',
    models:[["Let's go to the park.",'我们去公园吧。'],["Let's go to the cafe.",'我们去咖啡店吧。']],
    tip:'Let’s 表示「我们……吧」。go to 表示去某处。这里 park 和 cafe 前面都用 the。',
    speak:['邀请朋友一起去公园。',0],
    read:["I'm at home. Let's go to the cafe.",'说话的人想去哪里？','咖啡店','家里','at home 是现在的位置，go to the cafe 才是提议。'],
    write:['用 Let’s 提议去咖啡店。',"Let's go to the cafe.","Let's go to the café."]
  },{
    id:'when',title:'今天还是明天',intro:'用 today 或 tomorrow 确定见面日期。',
    models:[["Let's meet today.",'我们今天见吧。'],["Let's meet tomorrow.",'我们明天见吧。']],
    tip:'meet 是见面。today 是今天，tomorrow 是明天。日期放在句末，前面不用 at。',
    speak:['提议明天见面。',1],
    read:["Ben: Let's meet today.\nLily: I'm tired today. Let's meet tomorrow.",'莉莉建议什么时候见面？','明天','今天','莉莉今天累了，她的提议在最后一句。'],
    write:['用 Let’s 和 meet 写「我们今天见吧」。',"Let's meet today."]
  },{
    id:'can',title:'确认能不能来',intro:'听清 can 和 can’t，委婉说明自己来不了。',
    models:[['I can come.','我能来。'],["Sorry, I can't come.",'对不起，我来不了。']],
    tip:'come 是来。can 表示能，can’t 是不能。注意否定时 can’t 通常读得更重，sorry 表示抱歉。',
    speak:['朋友约你出门，你来不了，先道歉再回答。',1],
    read:["I can't come today. I can come tomorrow.",'我哪天能来？','明天','今天','今天对应 can’t，明天对应 can。'],
    write:['用 can 写「我今天能来」。','I can come today.']
  },{
    id:'meetup',title:'约好见面地点',intro:'把地点和时间合在一条邀请里。',
    models:[["Let's meet at the park at seven.",'我们七点在公园见吧。'],["Let's meet at the cafe at eight.",'我们八点在咖啡店见吧。']],
    tip:'at 可以出现两次。先说 at the park（在公园），再说 at seven（在七点）。',
    speak:['约朋友八点在咖啡店见。',1],
    read:["Ben: Let's meet at the park at seven.\nLily: I can come at eight.\nBen: OK. Eight!",'最后约好几点？','八点','七点','本先提七点，后来同意了莉莉说的八点。OK 表示同意。'],
    write:['用 Let’s meet 约八点在公园见。先写地点，再用英文写时间。',"Let's meet at the park at eight."]
  },{
    id:'weather',title:'看天气改计划',intro:'用 because 说清理由。',
    models:[["I'm at home because it's raining.",'因为下雨，我在家。'],["I'm at home because I'm tired.",'因为累了，我在家。']],
    tip:'because 是「因为」，后面说原因。it’s raining 表示正在下雨。先说结果，再补充原因。',
    speak:['告诉朋友你在家，因为正在下雨。',0],
    read:["It's raining. I'm at home. I can't come because I'm tired.",'我明确说来不了的原因是什么？','累了','下雨','虽然也提到下雨，但 because 后面才是本人给出的理由。'],
    write:['用 because 写「我在家，因为我累了」。',"I'm at home because I'm tired.",'I am at home because I am tired.',"I'm at home because I am tired.","I am at home because I'm tired."]
  },{
    id:'message',title:'给朋友回一条消息',intro:'综合练习 · 婉拒今天的邀请，另约时间和地点。',
    models:[["Sorry, I can't come today. Let's meet tomorrow.",'抱歉，我今天来不了。我们明天见吧。'],["I can come today. Let's meet at the cafe.",'我今天能来。我们在咖啡店见吧。']],
    tip:'先回应邀请，再给出新提议。试着把相约的地点、时间换成适合自己的安排。',
    speak:['你今天来不了。先道歉，说明情况，再约明天见。',0],
    read:["Ben: Let's go to the park today.\nLily: Sorry, I can't come today. Let's meet at the cafe tomorrow at eight.\nBen: OK!",'最终约在哪里，什么时候？','明天八点在咖啡店','今天八点在公园','第一句是原计划。最后 Ben 同意了莉莉改过的时间和地点。'],
    write:['先写「抱歉，我今天来不了。」再用 Let’s meet 约明天在公园见。地点在日期前。',"Sorry, I can't come today. Let's meet at the park tomorrow.","Sorry, I cannot come today. Let's meet at the park tomorrow."]
  }
]
