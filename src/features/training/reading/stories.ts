export interface Story {
  title:string
  paragraphs:[en:string,zh:string][]
  words:Record<string,string>
  questions:[question:string,answer:string,other:string,quote:string,why:string,third?:string][]
}

export function storyText(story:Story){
  const pattern=new RegExp('\\b('+Object.keys(story.words).sort((a,b)=>b.length-a.length).join('|')+')\\b','gi')
  return story.paragraphs.map(([en,zh])=>({
    zh,sentences:en.split(/(?<=[.!?]”?)\s+/).map(text=>({
      text,parts:text.split(pattern).map((part,i)=>({part,meaning:i%2?story.words[part.toLowerCase()]:''}))
    }))
  }))
}

export const stories:Record<string,Story>={
  'life-01':{
    title:'A Smile at the Door',
    paragraphs:[
      ['I see Ben. I smile. “Hello, Ben!”','我看见本。我笑了笑。“你好，本！”'],
      ['Ben smiles. “Hi, Mia!”','本也笑了。“嗨，米娅！”']
    ],
    words:{see:'看见',smile:'微笑',hello:'你好',smiles:'微笑',hi:'嗨，你好'},
    questions:[
      ['谁先开口问好？','米娅','本','Hello, Ben!','说 Hello 的人在叫本的名字。本回答时叫她米娅。'],
      ['Hi 在这里表示什么？','你好','再见','Hi, Mia!','本笑着回应问候。Hi 和 Hello 都可以在见面时用。']
    ]
  },
  'life-02':{
    title:'Two Name Tags',
    paragraphs:[
      ['“I am Mia.” I write my name.','“我是米娅。”我写下自己的名字。'],
      ['“I am Ben.” Ben writes his name. We have two name tags.','“我是本。”本写下自己的名字。我们有了两张名牌。']
    ],
    words:{'i am':'我是',write:'写','my name':'我的名字',his:'他的','name tags':'名牌'},
    questions:[
      ['讲故事的人叫什么？','米娅','本','I am Mia','I 代表说话的人。第一张名牌上写着米娅。'],
      ['本在自己的名牌上写了什么？','Ben','Mia','Ben writes his name','his name 指他自己的名字，前面一句说他叫 Ben。']
    ]
  },
  'life-03':{
    title:'One More Chair',
    paragraphs:[
      ['“Ben, this is my friend Sam.”','“本，这是我的朋友萨姆。”'],
      ['“Hi, Sam!” Ben gets a chair. Now we can all sit down.','“嗨，萨姆！”本搬来一把椅子。现在我们都能坐下了。']
    ],
    words:{'this is':'这是',friend:'朋友',chair:'椅子',all:'全都','sit down':'坐下'},
    questions:[
      ['说话人把谁介绍给了本？','萨姆','本自己','my friend Sam','this is 后面跟着要介绍的人。'],
      ['本为什么搬来椅子？','让大家都能坐下','准备离开','all sit down','多了一位朋友，也需要多一个座位。']
    ]
  },
  'life-04':{
    title:'A Little Dog',
    paragraphs:[
      ['I am sad today. I sit on a bench.','今天我很难过。我坐在长椅上。'],
      ['A little dog sits by me. It puts a ball on my shoe. Now I am happy.','一只小狗坐到我身边。它把一个球放在我的鞋上。现在我很开心。']
    ],
    words:{sad:'难过的',today:'今天',dog:'狗',ball:'球',now:'现在',happy:'开心的'},
    questions:[
      ['刚坐到长椅上时，“我”的心情怎样？','难过','开心','I am sad today','开头说 sad，后面才有变化。'],
      ['什么事情发生后，“我”开心起来？','小狗送来了球','小狗跑走了','a ball on my shoe','小狗把球放在鞋上。接着 Now 引出了新的心情。']
    ]
  },
  'life-05':{
    title:'Two Dots on a Map',
    paragraphs:[
      ['I am from China. Sam is from Canada.','我来自中国。萨姆来自加拿大。'],
      ['Sam has a map. He puts a dot on Canada. I put a dot on China.','萨姆有一张地图。他在加拿大的位置点了一个点。我在中国的位置也点了一个点。']
    ],
    words:{from:'来自',china:'中国',canada:'加拿大',map:'地图',dot:'小圆点'},
    questions:[
      ['萨姆来自哪个国家？','加拿大','中国','Sam is from Canada','找 Sam 后面的 from，接下来就是他的家乡。'],
      ['两个小圆点分别标出了什么？','各自的家乡','想去的旅行地点','a dot on China','两人都在自己来自的国家上做了标记。']
    ]
  },
  'life-06':{
    title:'One Cup for Each Friend',
    paragraphs:[
      ['Ben, Sam and I have a picnic. I have two cups.','本、萨姆和我一起野餐。我有两个杯子。'],
      ['Sam has one more cup. We count again. One, two, three!','萨姆还有一个杯子。我们又数了一遍。一、二、三！']
    ],
    words:{picnic:'野餐',two:'二',cups:'杯子','one more':'再一个',count:'数数',three:'三'},
    questions:[
      ['一开始“我”有几个杯子？','两个','三个','I have two cups','two 是二。先看“我”手里的数量。'],
      ['加上萨姆的杯子，每个人能分到一个吗？','能，正好够','不能，还差一个','One, two, three!','三个人共有三个杯子，每人一个。']
    ]
  },
  'life-07':{
    title:'The Green Cup',
    paragraphs:[
      ['Ben has milk and tea. “Milk or tea, Mia?”','本有牛奶和茶。“米娅，牛奶还是茶？”'],
      ['“Tea, please.” Ben gives me a green cup. The tea is warm.','“请给我茶。”本递给我一只绿杯子。茶是温的。']
    ],
    words:{milk:'牛奶',tea:'茶',or:'或者',please:'请',green:'绿色的',warm:'温热的'},
    questions:[
      ['本让米娅从哪两样饮品里选？','牛奶和茶','茶和咖啡','Milk or tea','or 把两个选项连在一起。'],
      ['绿杯子里装的是什么？','温茶','冷牛奶','The tea is warm','米娅选了茶。最后一句还告诉我们茶的温度。']
    ]
  },
  'life-08':{
    title:'A Bag for Sam',
    paragraphs:[
      ['At the bakery I ask for two rolls. “One bag?” the baker asks.','在面包店，我要了两个小面包。“装一个袋子吗？”面包师问。'],
      ['“Two bags, please. One roll is for me. One is for Sam.”','“请装两个袋子。一个面包给我，另一个给萨姆。”']
    ],
    words:{bakery:'面包店','ask for':'要，请求',rolls:'小面包',bag:'袋子',baker:'面包师',for:'给'},
    questions:[
      ['顾客买了几个小面包？','两个','一个','two rolls','rolls 指小面包。后面的 bag 指包装袋。'],
      ['为什么请面包师分开装？','有一个要带给萨姆','面包师没有大袋子','One is for Sam','这里的 One 代指一个小面包，两个人各拿一袋。']
    ]
  },
  'life-09':{
    title:'Three Dollars',
    paragraphs:[
      ['I have three dollars. “How much is this red pen?” I ask. “Four dollars.”','我有三美元。“这支红笔多少钱？”我问。“四美元。”'],
      ['The blue pen is two dollars. I buy it. I have one dollar left.','蓝笔两美元。我买下它。还剩一美元。']
    ],
    words:{'how much':'多少钱',red:'红色的',pen:'笔',four:'四',blue:'蓝色的',buy:'买',left:'剩下的'},
    questions:[
      ['哪支笔的价格超过了手里的钱？','红笔','蓝笔','Four dollars','第一句说只有三美元，红笔要四美元。'],
      ['买下蓝笔后还剩多少钱？','一美元','两美元','one dollar left','三美元减去两美元，剩下一美元。left 表示剩下。']
    ]
  },
  'life-10':{
    title:'The Clock in the Kitchen',
    paragraphs:[
      ['“What time is it?” I ask. “Seven,” says Dad. I run to the door.','“几点了？”我问。“七点。”爸爸说。我跑向门口。'],
      ['“Wait! Your bus comes at eight.” I look at the clock and sit down for breakfast.','“等等！你的公交车八点才来。”我看了看钟，坐下来吃早饭。']
    ],
    words:{'what time':'几点',seven:'七',wait:'等等',bus:'公交车',eight:'八',clock:'钟',breakfast:'早饭'},
    questions:[
      ['爸爸说现在几点？','七点','八点','Seven','七点是现在的时间，八点是公交车来的时间。'],
      ['为什么“我”又坐下来吃饭了？','车还要一小时才来','已经错过了车','comes at eight','从七点到八点还有一个小时。']
    ]
  },
  'life-11':{
    title:'A Rainy Morning',
    paragraphs:[
      ['I walk to school with Ben every day. Today it is raining. Ben has an umbrella. I do not.','我每天和本走路去上学。今天下雨了。本有伞，我没有。'],
      ['“Come on!” says Ben. We walk to school under one big umbrella.','“来吧！”本说。我们合撑一把大伞走路去上学。']
    ],
    words:{walk:'步行','every day':'每天',raining:'下雨',umbrella:'雨伞',under:'在……下面','come on':'来吧'},
    questions:[
      ['今天两人怎么去学校？','步行','坐公交车','We walk to school','注意最后一句。下雨了，两人仍然选择步行。'],
      ['他们怎样解决只有一把伞的问题？','合撑一把伞','一个人留在家里','under one big umbrella','We 指两个人，one 指一把伞。']
    ]
  },
  'life-12':{
    title:'Two Gates',
    paragraphs:[
      ['“See you at the park at four!” Ben says. At four I am at the big gate. Where is Ben?','“四点公园见！”本说。四点时我到了大门口。本在哪里？'],
      ['My phone rings. “I am at the small gate.” I turn around. There he is!','我的电话响了。“我在小门口。”我转过身。原来他在那里！']
    ],
    words:{park:'公园',four:'四',gate:'门，入口',phone:'电话',small:'小的','turn around':'转身'},
    questions:[
      ['本在哪儿等？','小门口','大门口','I am at the small gate','电话里说 I 的人是本。他在小门口。'],
      ['下次怎样约，才更容易碰面？','说清四点在公园的哪扇门见','只重复四点见','at the big gate','两人的时间相同，但一开始选的入口不同。']
    ]
  },
  'life-13':{
    title:'A Letter on My Card',
    paragraphs:[
      ['I go to the library for a new card. The woman at the desk asks for my last name. “Lin,” I say. She writes “Lim” on a form.','我去图书馆办新卡。前台的女士问我姓什么。“林。”我说。她在表格上写了 Lim。'],
      ['“Can you spell it?” she asks. “L-I-N.” She changes the last letter. Now my card says “Mia Lin”.','“你能拼一下吗？”她问。“L-I-N。”她改了最后一个字母。现在卡片上写着 Mia Lin。']
    ],
    words:{library:'图书馆',card:'卡片',desk:'服务台','last name':'姓',form:'表格',spell:'拼写',letter:'字母'},
    questions:[
      ['前台一开始把米娅的姓写成了什么？','Lim','Lin','writes “Lim”','先找写在表格上的名字。卡片上的是修改后的拼写。'],
      ['怎样纠正这个姓的拼写？','把末尾的 M 改为 N','把开头的 L 改为 N','L-I-N','前三个字母逐个比较。L 和 I 相同，只有最后一个字母需要改。']
    ]
  },
  'life-14':{
    title:'A Missing Number',
    paragraphs:[
      ['Sam and I are in a new art class. I want to send him a photo of our first picture. He gives me his phone number on a small piece of paper.','我和萨姆在上新的美术课。我想把我们第一幅画的照片发给他。他在一张小纸条上写了电话号码给我。'],
      ['I cannot read the last number. “Is that a six or an eight?” I ask. Sam laughs. “An eight! Here, let me call you.” Now I can save his number.','我看不清最后一个数字。“那是六还是八？”我问。萨姆笑了。“是八！来，我给你打个电话。”现在我能存下他的号码了。']
    ],
    words:{'art class':'美术课',send:'发送',photo:'照片','phone number':'电话号码',paper:'纸',call:'打电话',save:'保存'},
    questions:[
      ['米娅为什么想要萨姆的号码？','想发给他一张照片','想请他报名参加课程','send him a photo','send him 表示发给他，后面说明了要发的东西。'],
      ['萨姆直接打电话有什么好处？','米娅可以从来电中保存号码','米娅就不用拍照片了','let me call you','纸条上的数字看不清，来电记录能解决这个问题。']
    ]
  },
  'life-15':{
    title:'Who Made the Cake?',
    paragraphs:[
      ['My friend Ben looks at a family photo in our kitchen. “Is that your mother with the big cake?” he asks. “No, that is my aunt June. She and Mum are sisters.”','朋友本在我家厨房看一张全家福。“拿着大蛋糕的是你妈妈吗？”他问。“不是，那是我的姨妈琼。她和妈妈是姐妹。”'],
      ['“Does your aunt make cakes?” “No, she makes bread. Look at the little boy next to her. He is my brother. The cake is his first one!”','“你姨妈做蛋糕吗？”“不，她做面包。看看她旁边的小男孩。他是我弟弟。那是他做的第一个蛋糕！”']
    ],
    words:{family:'家庭',mother:'母亲',aunt:'姨妈，姑妈',sisters:'姐妹',bread:'面包','next to':'紧挨着',brother:'兄弟'},
    questions:[
      ['照片里拿着蛋糕的是谁？','姨妈琼','妈妈','that is my aunt June','本先猜是妈妈，回答中的 No 纠正了这个猜测。'],
      ['谁做了照片里的蛋糕？','米娅的弟弟','米娅的姨妈','The cake is his first one','his 指前面的男孩。拿蛋糕的人和做蛋糕的人是两个人。']
    ]
  },
  'life-16':{
    title:'Breakfast on Tuesdays',
    paragraphs:[
      ['I usually get up at seven and eat breakfast with my brother. He makes toast. I make tea. We leave home at eight.','我通常七点起床，和弟弟一起吃早饭。他烤面包，我泡茶。我们八点出门。'],
      ['On Tuesdays he has a music lesson before school. He leaves at seven. I get up at half past six on Tuesdays, so we can still have breakfast together. He plays a song for me before he goes.','星期二，他上学前有一节音乐课，七点就得出门。每逢周二我六点半起床，这样我们仍能一起吃早餐。出门前他会给我弹首曲子。']
    ],
    words:{usually:'通常','get up':'起床',toast:'烤面包片','leave home':'出门',before:'在……之前','half past six':'六点半',together:'一起'},
    questions:[
      ['星期二米娅几点起床？','六点半','七点','half past six on Tuesdays','usually 说通常的情况，on Tuesdays 引出了例外。'],
      ['她改变作息主要是为了什么？','和弟弟一起吃早饭','和弟弟一起上音乐课','still have breakfast together','so 后面说明早起可以做到什么。要上音乐课的是弟弟。']
    ]
  },
  'life-17':{
    title:'The Last Bag of Apples',
    paragraphs:[
      ['At the market, I see a bag of six apples for three dollars. I want apples for lunch, but I only need two. “Can I buy just two?” I ask.','在市场上，我看到一袋六个苹果，售价三美元。我想午餐吃苹果，但只需要两个。“可以只买两个吗？”我问。'],
      ['“Yes. Two apples are one dollar,” says the man. Ben wants four apples for his family. We buy the bag together. Ben gives me two dollars, and I give him four apples.','“可以。两个苹果一美元。”摊主说。本想给家人买四个苹果。我们合起来买了一袋。本给我两美元，我给他四个苹果。']
    ],
    words:{market:'市场',bag:'袋子',apples:'苹果',lunch:'午餐',need:'需要',just:'只，仅',dollars:'美元',together:'一起'},
    questions:[
      ['一整袋里有多少个苹果？','六个','四个','a bag of six apples','a bag of 后面说明整袋的数量。四个是本分到的。'],
      ['最后米娅为自己的两个苹果付了多少钱？','一美元','三美元','Ben gives me two dollars','整袋三美元。本分摊两美元，米娅实际付一美元。']
    ]
  },
  'life-18':{
    title:'One Soup, Two Spoons',
    paragraphs:[
      ['Ben and I go to a small restaurant. The tomato soup smells good, but the bowls are very big. “Can we share one bowl?” I ask the waiter.','本和我去了一家小餐厅。番茄汤闻起来不错，但碗特别大。“我们能合点一碗吗？”我问服务员。'],
      ['“Of course. Would you like bread with that?” We order one bowl of soup and two pieces of bread. The waiter brings one spoon. Ben looks at me. “You go first!” I smile and ask for another spoon.','“当然可以。需要配面包吗？”我们点了一碗汤和两片面包。服务员拿来一把勺子。本看着我说：“你先来！”我笑着又要了一把勺子。']
    ],
    words:{restaurant:'餐厅',soup:'汤',share:'分享，合用',bowl:'碗',waiter:'服务员',order:'点餐',spoon:'勺子',another:'再一个'},
    questions:[
      ['两人为什么只要一碗汤？','一碗的分量很大','本不喜欢番茄','the bowls are very big','提到碗很大后，米娅马上问能不能一起喝。'],
      ['米娅最后又要了什么？','一把勺子','一碗汤','another spoon','another 后的名词说明她需要再来一件什么东西。']
    ]
  },
  'life-19':{
    title:'The Green Jacket',
    paragraphs:[
      ['I try on a green jacket in a shop. It is a small. I like the color, but I cannot close it. “Do you have this in a medium?” I ask.','我在店里试穿一件绿色夹克。它是小码。我喜欢这个颜色，可是扣不上。“这件有中码吗？”我问。'],
      ['“Only in blue,” says the woman. She shows me a different green jacket in a medium. I put it on and close it. It fits! I check the price. It is five dollars less than the first jacket.','“只有蓝色的。”店员说。她拿给我另一款绿色的中码夹克。我穿上，扣好。正合身！我看了看价格。它比第一件便宜五美元。']
    ],
    words:{'try on':'试穿',jacket:'夹克',small:'小码',close:'扣上，合上',medium:'中码',different:'不同的',fits:'合身','less than':'比……少'},
    questions:[
      ['第一件夹克有什么问题？','太小，扣不上','太大，袖子长','I cannot close it','穿上却扣不起来，所以她想换大一号。'],
      ['最后试穿的那件是什么样的？','绿色中码，价格更低','蓝色中码，价格更高','a different green jacket in a medium','蓝色是第一款的中码。后来换了款式，有绿色中码，还便宜五美元。']
    ]
  },
  'life-20':{
    title:'The Wrong Station',
    paragraphs:[
      ['I need to catch a train. I see a sign for the bus station, but I cannot find the train station. A man at a flower shop helps me.','我得去赶火车。我看到一个指向汽车站的标志，却找不到火车站。花店的一位男士来帮我。'],
      ['“Go straight past the bank. Turn right at the bridge. The train station is on your left, next to the hotel.”','“直走，经过银行。在桥边右转。火车站就在你的左手边，紧挨着酒店。”'],
      ['I follow his directions. Five minutes later, I see the hotel and hear a train.','我按他说的走。五分钟后，我看到了酒店，也听到了火车声。']
    ],
    words:{'bus station':'汽车站','train station':'火车站','go straight':'直走',past:'经过','turn right':'右转',bridge:'桥',left:'左边',directions:'路线指引'},
    questions:[
      ['走到哪儿才需要右转？','桥边','银行门口','Turn right at the bridge','先经过银行，再到桥边转弯。'],
      ['看到哪座建筑，说明快到火车站了？','酒店','花店','next to the hotel','花店是问路的地方，酒店才紧挨火车站。']
    ]
  },
  'life-21':{
    title:'A Ticket for Friday',
    paragraphs:[
      ['“One ticket to York for Friday morning, please,” says Sam. “Single or return?” asks the woman at the station. Sam wants to come back on Sunday, so he asks for a return ticket.','“请给我一张星期五早上去约克的票。”萨姆说。“单程还是往返？”车站售票员问。萨姆星期天想回来，所以他要了一张往返票。'],
      ['The train at nine is full. There is a seat on the train at ten. Sam buys the ticket and sends me a message. “See you at eleven. Can you meet me at York station?”','九点的车满了。十点的车上还有座位。萨姆买了票，给我发来一条消息。“十一点见。你能来约克站接我吗？”']
    ],
    words:{ticket:'车票',friday:'星期五',single:'单程',return:'往返','come back':'回来',full:'满的，满座的',seat:'座位',message:'消息'},
    questions:[
      ['萨姆为什么买往返票？','他星期天还要回来','他和朋友两个人一起去','come back on Sunday','return 指包括返程，和乘客人数无关。'],
      ['萨姆买的是几点出发的车票？','十点','十一点','a seat on the train at ten','九点的车已满，十点有座。十一点是见面时间。']
    ]
  },
  'life-22':{
    title:'Just in Time for the Pool',
    paragraphs:[
      ['Ben and I want to swim on Saturday. The pool opens at nine and closes at six. We plan to go at five because Ben works in the afternoon.','本和我想星期六游泳。泳池九点开门，六点关门。本下午要工作，我们打算五点去。'],
      ['I call the pool. “Can we come in at five?” “Yes, but we stop selling tickets at half past five. Please leave the water at a quarter to six.”','我打电话给泳池。“五点可以进吗？”“可以，但五点半就停止售票。请在五点四十五分离开水池。”'],
      ['Ben finishes work early. We arrive at four and have more time to swim.','本提前下班了。我们四点就到了，有了更多时间游泳。']
    ],
    words:{pool:'游泳池',opens:'开门',closes:'关门','come in':'进来','half past five':'五点半','a quarter to six':'五点四十五分',early:'提前',arrive:'到达'},
    questions:[
      ['五点四十分到场还能买票吗？','不能，已经停止售票','能，还没到关门时间','stop selling tickets at half past five','停止售票早于关门。五点四十分比停售时间晚十分钟。'],
      ['两人为什么比原计划早到了？','本提前下班','泳池提早关门','Ben finishes work early','原计划五点去，提前下班让他们四点就能到。']
    ]
  },
  'life-23':{
    title:'A Photo Walk',
    paragraphs:[
      ['Sam loves taking photos of birds. I like drawing, but birds never sit still for me. On Sunday we take our bags to the river. Sam has a camera. I have a pencil and a small book.','萨姆喜欢给鸟拍照。我喜欢画画，可鸟儿从来不肯停下来让我画。星期天，我们背着包来到河边。萨姆带了相机，我带了铅笔和一本小册子。'],
      ['A blue bird lands on a rock. Sam takes a photo. The bird flies away. “Here,” he says. He shows me the photo. Now I can draw the bird at home, too.','一只蓝色的鸟落在石头上。萨姆拍了照。鸟飞走了。“给你看。”他说。他把照片给我看。这下我在家也能画那只鸟了。']
    ],
    words:{'taking photos':'拍照',drawing:'画画','sit still':'静坐不动',river:'河',camera:'相机',pencil:'铅笔',rock:'石头','flies away':'飞走'},
    questions:[
      ['谁带了相机去河边？','萨姆','米娅','Sam has a camera','萨姆喜欢拍照，米娅带的是绘画工具。'],
      ['照片帮米娅解决了什么问题？','鸟飞走后仍能照着画','她没有带铅笔','He shows me the photo','鸟不会一直停着，照片却可以带回家慢慢看。']
    ]
  },
  'life-24':{
    title:'An Extra Seat',
    paragraphs:[
      ['My brother has two tickets for a school concert on Saturday. He plays the guitar in the concert. My parents are away, so I have an extra ticket. I call Ben.','弟弟有两张星期六学校音乐会的门票。他要在音乐会上弹吉他。爸妈不在家，所以我多了一张票。我给本打电话。'],
      ['“Would you like to come with me? The concert starts at seven.” “I’d love to! Can we meet at the school gate at six thirty?”','“你愿意和我一起去吗？音乐会七点开始。”“好啊！我们六点半在学校门口见，可以吗？”'],
      ['“Great. I have both tickets.” At six thirty Ben is there with a small bunch of flowers for my brother.','“好。两张票都在我这儿。”六点半，本到了，还给我弟弟带了一小束花。']
    ],
    words:{concert:'音乐会',guitar:'吉他',parents:'父母',extra:'多余的','would you like':'你愿意……吗','i’d love to':'我很乐意',both:'两个都',flowers:'花'},
    questions:[
      ['本用哪句话接受了邀请？','I’d love to!','Would you like to come with me?','I’d love to!','Would you like to 用来邀请，I’d love to 表示很愿意。'],
      ['本到校门口时，离演出开始还有多久？','半小时','一个小时','starts at seven','约好六点半见，七点开始演出，两者相差三十分钟。']
    ]
  },
  'life-25':{
    title:'A Table by the Window',
    paragraphs:[
      ['It is Mum’s birthday on Friday. She loves the little fish restaurant by the river. I call on Wednesday to book a table for four at seven on Friday. I ask for a table by the window.','星期五是妈妈的生日。她喜欢河边那家做鱼的小餐馆。我星期三打电话，想订星期五七点的四人桌，希望能靠窗。'],
      ['“We have a table at seven, but it’s near the kitchen,” the man says. “The window table is free at half past seven. Would you like to wait?” I check with Dad. He finishes work at seven, so the later time is better.','“七点有位子，但在厨房附近。”接电话的人说，“靠窗的位置七点半有空。您愿意等一等吗？”我问了问爸爸。他七点下班，所以晚一点更好。'],
      ['“Half past seven, please. The name is Lin.” On Friday we get there ten minutes early. Mum sees the lights on the river and takes a photo before she even sits down.','“那就七点半吧。我姓林。”星期五，我们提前十分钟到达。妈妈看到河面上的灯光，连坐都没坐下就先拍了一张照片。']
    ],
    words:{birthday:'生日',restaurant:'餐馆','book a table':'预订餐桌',window:'窗户',kitchen:'厨房',free:'空着的','check with':'向……确认',later:'更晚的','get there':'到达那里',lights:'灯光'},
    questions:[
      ['订的是哪天、几个人的桌子？','星期五，四人','星期三，四人','a table for four','星期三是打电话的日子。妈妈在星期五过生日，for four 指四人。','星期五，两人'],
      ['为什么七点半这个选项更合适？','能靠窗，爸爸也有时间赶来','餐馆七点半才开门','He finishes work at seven','爸爸七点才下班，靠窗的位子也要到七点半才有空。','厨房七点半停止营业'],
      ['一家人实际几点到店？','七点二十分','七点十分','ten minutes early','从确认的七点半往前推十分钟。','七点四十分']
    ]
  },
  'life-26':{
    title:'The Blue Key Card',
    paragraphs:[
      ['After a long train ride, Sam and I arrive at the Lake Hotel at noon. Our booking is for two nights. The woman at reception looks up my name. “Your room will be ready at two. You can leave your bags here.”','坐了很久的火车后，萨姆和我中午到了湖畔酒店。我们预订了两晚。前台女士查了我的名字。“房间两点可以入住。你们可以把行李放在这里。”'],
      ['She gives us a yellow ticket for the bags. We have lunch near the lake and come back at two. I give her the ticket. She brings our bags and two blue key cards.','她给了我们一张黄色的行李寄存票。我们在湖边吃了午饭，两点回来。我把寄存票交给她。她拿来了行李和两张蓝色房卡。'],
      ['Our room is on the third floor. Sam tries his card at room 306. Nothing happens. I look at the little paper cover. “Try 360, Sam. We’re at the wrong door!”','我们的房间在三楼。萨姆在 306 房门口试了试房卡，毫无反应。我看了一眼房卡的小纸套。“试试 360，萨姆。我们走错门啦！”']
    ],
    words:{'at noon':'中午',booking:'预订',reception:'接待处',ready:'准备好的','leave your bags':'寄放行李',ticket:'票，凭条','key cards':'房卡','third floor':'三楼',cover:'套子',wrong:'错误的'},
    questions:[
      ['中午到店后为什么先去吃午饭？','房间两点才能入住','前台找不到预订记录','ready at two','前台确认两点才能进房间，先帮他们寄存了行李。','酒店只在中午办理退房'],
      ['取回行李时米娅交给前台什么？','黄色凭条','蓝色房卡','a yellow ticket for the bags','黄色凭条对应行李，蓝色房卡是后来拿到的。','火车票'],
      ['房卡第一次为什么没能开门？','把 360 看成了 306','房卡需要先付费激活','Try 360','纸套上写的是 360，萨姆却站在 306 门前。','房间不在三楼']
    ]
  },
  'life-27':{
    title:'A Change at Central Station',
    paragraphs:[
      ['Ben and I are waiting for the 10:20 train to Hill Park. Our tickets say platform 4. There is a small coffee shop on the platform. Ben goes inside to buy two drinks while I stay with the bags.','本和我在等十点二十分开往山林公园的火车。票上写的是四号站台。站台上有一家小咖啡店。本进去买两杯饮料，我留下来看行李。'],
      ['At ten past ten, I hear a message. “The 10:20 train to Hill Park will now leave from platform 6. The train on platform 4 is going to Green Bay.” I check the screen. It shows the same change.','十点十分，我听到一则通知。“十点二十分开往山林公园的列车现改从六号站台发车。四号站台的列车开往绿湾。”我看了看屏幕，上面显示了同样的变更。'],
      ['I wave to Ben through the window. We take our coffee and go over the bridge to platform 6. When we sit down on the train, the clock says 10:17.','我隔着窗户朝本挥手。我们拿上咖啡，过了天桥来到六号站台。在火车上坐下时，时钟显示十点十七分。']
    ],
    words:{waiting:'等待',platform:'站台',inside:'里面',while:'在……的时候','ten past ten':'十点十分',message:'通知，消息','leave from':'从……发车',screen:'显示屏',change:'变更',bridge:'桥'},
    questions:[
      ['通知里改变了哪项信息？','前往山林公园的站台','前往山林公园的发车时间','will now leave from platform 6','车次时间仍是 10:20。变的是发车站台。','他们要去的目的地'],
      ['如果仍在四号站台上车，可能会去哪里？','绿湾','山林公园','is going to Green Bay','通知后半句特意说明了四号站台列车的目的地。','中央车站'],
      ['他们坐下时，离计划发车还有多久？','三分钟','七分钟','10:17','十点二十分减去十点十七分，剩三分钟。','十分钟']
    ]
  },
  'life-28':{
    title:'The Red Ribbon',
    paragraphs:[
      ['At the airport my sister and I put our two black suitcases next to the check-in desk. They look almost the same. My sister puts a red ribbon on hers so we can tell them apart later.','在机场，我和姐姐把两个黑色行李箱放在值机柜台旁。它们看起来几乎一模一样。姐姐在她的箱子上系了一条红丝带，方便我们稍后辨认。'],
      ['For this flight, each of us can check in one bag of up to 20 kilos. My bag weighs 22 kilos. My sister’s weighs 16. “Would you like to move something into the other bag?” asks the man at the desk.','这趟航班上，我们每人能托运一件不超过二十公斤的行李。我的箱子重二十二公斤，姐姐的重十六公斤。“你们要把一些东西挪到另一个箱子里吗？”柜台的男士问。'],
      ['I move three kilos of books into her suitcase. Both bags now weigh 19 kilos. At the end of the flight, I see a black bag with a red ribbon. “There’s yours!” I tell my sister.','我把三公斤书放进姐姐的箱子。两个箱子现在各重十九公斤。航班结束后，我看到一个系着红丝带的黑色行李箱。“你的来了！”我告诉姐姐。']
    ],
    words:{airport:'机场',suitcases:'行李箱','check-in desk':'值机柜台',almost:'几乎',ribbon:'丝带','tell them apart':'把它们区分开','check in':'托运行李','up to':'最多，不超过',weighs:'重达',move:'挪动'},
    questions:[
      ['按这趟航班的托运说明，哪件行李一开始超重？','米娅的行李箱','姐姐的行李箱','My bag weighs 22 kilos','每件上限二十公斤。米娅的二十二公斤超了两公斤。','两件都超重'],
      ['为什么挪走三公斤之后两件都合适？','一件减到十九公斤，另一件加到十九公斤','两件都减掉了三公斤','three kilos of books','二十二减三和十六加三的结果都是十九。','航班把上限改成了二十二公斤'],
      ['最后米娅凭什么认出了姐姐的箱子？','红色丝带','黑色箱体','a red ribbon on hers','两个箱子都是黑色，只有姐姐的系着红丝带。','箱子里的书']
    ]
  },
  'life-29':{
    title:'Not at Three After All',
    paragraphs:[
      ['On Thursday, I ask Ben to meet me outside the cinema at three on Saturday. We want to see a film at 3:30. On Friday evening, a message from Ben arrives while I am making dinner.','星期四，我约本星期六三点在电影院外面见。我们想看三点半的电影。星期五晚上，我正在做晚饭时收到了本的消息。'],
      ['“Sorry, I have to work until four tomorrow. Can we meet at 4:15 instead?” I check the cinema website. The next film starts at six. There is a bookshop across the street, but it closes at five.','“抱歉，我明天得工作到四点。我们改到四点一刻见好吗？”我查了电影院的网站。下一场六点开始。街对面有家书店，但五点就关门。'],
      ['“Let’s meet at the bookshop at 4:30,” I write. “We can look at books and then get something to eat before the film.” Ben sends a picture of a smiling cat. Then he writes, “Yes, see you there at 4:30!”','“我们四点半在书店见吧。”我写道，“可以看看书，然后在电影开场前吃点东西。”本发来一张小猫微笑的图片。接着他写道：“好，四点半在那儿见！”']
    ],
    words:{outside:'在……外面',cinema:'电影院',film:'电影',until:'直到',instead:'改为，代替',website:'网站','across the street':'在街对面',closes:'打烊','something to eat':'吃的东西',before:'在……之前'},
    questions:[
      ['本为什么赶不上三点半的电影？','他要工作到四点','他要去书店上班','work until four tomorrow','消息是星期五发的，tomorrow 指原本约好看电影的星期六。','他得在家做晚饭'],
      ['最终双方都确认了哪个见面方案？','四点半在书店','四点一刻在电影院','see you there at 4:30','本最后确认了米娅的新建议。there 指前面提到的书店。','三点在电影院外面'],
      ['按计划见面后，还有多久能在书店看书？','半小时','一小时','it closes at five','四点半到五点有半小时。六点是电影开始的时间。','一个半小时']
    ]
  },
  'life-30':{
    title:'Only One Side Works',
    paragraphs:[
      ['I buy a pair of white headphones on Monday. On the bus home, I play a song. I can only hear it on the left side. At home I try the headphones with my brother’s phone. The right side is still quiet.','星期一我买了一副白色耳机。坐公交回家时，我放了一首歌，只有左边听得到。到家后我用弟弟的手机试了这副耳机。右边依旧没声音。'],
      ['On Tuesday I take the headphones, the box and the receipt back to the shop. “Can I exchange these for another pair?” I ask. The woman checks them and says, “We only have black ones left. Or I can give you your money back.”','星期二，我把耳机、盒子和小票一起带回店里。“可以帮我换一副吗？”我问。店员检查后说：“我们只剩黑色的了。或者我可以给你退款。”'],
      ['I choose the black ones. This time I try them before I leave the shop. The woman smiles when she sees me move my head to the music.','我选了黑色的。这次我离开商店前先试了一下。店员看到我跟着音乐摇头，笑了起来。']
    ],
    words:{'a pair of':'一副',headphones:'耳机','left side':'左侧',quiet:'安静的，没有声音的',receipt:'小票',exchange:'换货',another:'另一个','money back':'退还的钱',choose:'选择','this time':'这一次'},
    questions:[
      ['用第二部手机测试后发现了什么？','耳机右边仍然没有声音','耳机左边也坏了','The right side is still quiet','still 强调换手机之后，相同的问题依然存在。','弟弟的手机没有电'],
      ['店员提供了哪两种解决办法？','换黑色耳机或退款','换白色耳机或免费维修','give you your money back','白色已经没有库存。黑色还有，也可以退款。','等待新货或只换右边'],
      ['为什么这次要在离店前试用？','想确认新耳机能正常使用','想让店员帮她选颜色','before I leave the shop','上一次离店后才发现问题，这次先检查就能及时处理。','想把耳机借给弟弟']
    ]
  },
  'life-31':{
    title:'A Little Yellow Star',
    paragraphs:[
      ['When I get home from the library, I reach into my bag for my keys. They are not there. I look in my coat and under the books. Then I remember taking my coat off at a café near the library.','从图书馆回到家，我伸手到包里拿钥匙。钥匙不在。我翻了外套，也看了书底下。接着我想起在图书馆附近的咖啡馆脱过外套。'],
      ['I call the café. “Did anyone find a set of keys near the window this afternoon?” The man says, “We have two sets here. Can you describe yours?”','我打电话给咖啡馆。“今天下午有人在窗边捡到一串钥匙吗？”店员说：“我们这里有两串。能描述一下你的吗？”'],
      ['“There are three keys on a silver ring. There’s a little yellow star on it. My sister made the star for me.”','“银色钥匙环上有三把钥匙。上面还有一颗黄色的小星星，是我姐姐做给我的。”'],
      ['“I can see the star,” he says. “Come to the counter before we close at eight.” My sister is waiting outside with her bike. “Let’s go and get my star back,” she says.','“我看到那颗星星了。”他说，“请在八点打烊前来柜台。”姐姐已经推着自行车在外面等我。“走，咱们把我的星星找回来。”她说。']
    ],
    words:{keys:'钥匙',coat:'外套',remember:'想起','a set of':'一串，一套',describe:'描述',silver:'银色的',ring:'环',star:'星星',counter:'柜台','get my star back':'把我的星星拿回来'},
    questions:[
      ['为什么店员还要米娅描述钥匙？','店里有两串待认领的钥匙','店里不接受电话询问','We have two sets here','店员需要能区分两串钥匙的细节。','她没有说明丢失地点'],
      ['什么特征最终让店员认出了钥匙？','姐姐做的黄色小星星','一把黄色的钥匙','I can see the star','店员确认他看到了星星。它挂在钥匙环上。','图书馆的借书卡'],
      ['米娅准备去哪里取回钥匙？','八点前到咖啡馆柜台','八点后到图书馆前台','Come to the counter before we close at eight','电话打给咖啡馆，before 说明必须在关门前到。','明天到车站失物处']
    ]
  },
  'life-32':{
    title:'The Appointment Card',
    paragraphs:[
      ['On Monday morning, I call Green Street Clinic to make an appointment. The woman on the phone asks for my full name and date of birth. “Is this your first visit?” she asks. I say yes.','星期一早上，我打电话到绿街诊所预约。接电话的女士问了我的全名和出生日期。“这是您第一次来吗？”她问。我说是的。'],
      ['“We have a time at nine tomorrow morning, or at half past two on Thursday.” I have a class on Tuesday morning. “Thursday afternoon, please,” I say. She asks me to arrive fifteen minutes early to fill in a form.','“明早九点有空，或者星期四两点半也可以。”星期二早上我有课。“那就星期四下午吧。”我说。她请我提前十五分钟到，填一张表。'],
      ['A message arrives a minute later. The clinic has two doors. The message says to use the side door on Garden Road. I write the time and the door on a card and put it in my bag.','一分钟后，我收到一条消息。诊所有两扇门，消息里说走花园路上的侧门。我把时间和入口写在卡片上，放进了包里。']
    ],
    words:{clinic:'诊所','make an appointment':'预约','full name':'全名','date of birth':'出生日期','first visit':'初次来访',thursday:'星期四','fifteen minutes':'十五分钟','fill in':'填写',form:'表格','side door':'侧门'},
    questions:[
      ['米娅为什么没选星期二早上？','那时有课','诊所星期二不开门','a class on Tuesday morning','她在星期一打电话，明早指星期二早上。','那时还没收到短信'],
      ['要提前十五分钟到，应该几点到达？','星期四下午两点一刻','星期四下午两点半','fifteen minutes early','预约是两点半，提前十五分钟到就是两点一刻。','星期四下午两点四十五分'],
      ['哪张便条最适合放进包里？','周四下午，花园路侧门','周二上午，绿街正门','side door on Garden Road','诊所的名字里有绿街，但消息中特别指明了花园路的侧门。','周四上午，绿街正门']
    ]
  },
  'life-33':{
    title:'A Drip in the Kitchen',
    paragraphs:[
      ['On Sunday night, Ben hears a small sound in the kitchen. A drop of water falls into the empty sink every few seconds. By Monday morning the sound is louder, so he sends his landlord a short video.','星期天晚上，本听见厨房里有细小的声音。每隔几秒就有一滴水落进空水槽。星期一早上声音更大了，于是他给房东发了一段短视频。'],
      ['“The kitchen tap is leaking again. Can someone come and fix it? I’m in flat 8, above the bakery.”','“厨房水龙头又漏水了。能请人来修一下吗？我住在面包店楼上的八号公寓。”'],
      ['The landlord replies, “Someone can come between ten and twelve today, or after five tomorrow. Will you be at home?” Ben is at work until four every day. He chooses Tuesday evening.','房东回复：“今天十点到十二点之间有人能来，明天五点以后也行。你会在家吗？”本每天要工作到四点。他选了星期二傍晚。'],
      ['On Tuesday, a woman arrives at 5:15 with a small red toolbox. Twenty minutes later, Ben can hear the clock in the kitchen again.','星期二五点一刻，一位女士提着一个红色的小工具箱来了。二十分钟后，本又能听清厨房里的钟声了。']
    ],
    words:{'a drop of':'一滴',sink:'水槽',landlord:'房东',tap:'水龙头',leaking:'漏水',fix:'修理',flat:'公寓',above:'在……上方',replies:'回复',toolbox:'工具箱'},
    questions:[
      ['本请房东安排修理什么？','厨房水龙头','厨房里的钟','The kitchen tap is leaking again','tap 指水龙头，leaking 表示正在漏水。','面包店的水槽'],
      ['哪段时间符合本的工作安排？','星期二五点以后','星期一上午十点到十二点','at work until four every day','他四点下班，星期一上午没人能在家等。','星期二中午十二点以前'],
      ['结尾又能听到钟声，暗示了什么？','水滴声应该已经停了','维修人员换了一只新钟','hear the clock in the kitchen again','前文一直在写水滴声。维修后钟声重新清晰，暗示漏水问题解决了。','房东搬到了楼下']
    ]
  },
  'life-34':{
    title:'A Box of Paints',
    paragraphs:[
      ['Sam orders a box of paints for our art class on Friday. On Wednesday he gets a message from the delivery company. His parcel will arrive on Thursday between one and three. He has to work at the library until four.','萨姆为星期五的美术课订了一盒颜料。星期三，他收到了快递公司的消息。包裹将在星期四一点到三点之间送到。他得在图书馆工作到四点。'],
      ['He can change the delivery to Friday afternoon or collect the parcel from the corner shop. The class starts at ten on Friday morning, so he chooses the shop. It stays open until eight.','他可以改到星期五下午配送，也可以去街角的商店自取。课程星期五上午十点就开始，所以他选了商店。那里一直营业到晚上八点。'],
      ['At half past two on Thursday another message arrives. “Your parcel is ready. Show this code to the shop assistant.” Sam saves the message. On his way home, he shows the code on his phone and picks up the box.','星期四两点半，另一条消息来了。“您的包裹已可领取。请向店员出示这个取件码。”萨姆保存了消息。回家路上，他用手机出示取件码，拿到了盒子。']
    ],
    words:{orders:'订购',paints:'绘画颜料',delivery:'配送',parcel:'包裹',between:'在……之间',collect:'领取','corner shop':'街角小店',code:'取件码',assistant:'店员','picks up':'取走'},
    questions:[
      ['萨姆为什么不能在家等星期四的快递？','预计送达时他还在上班','那时他在上美术课','work at the library until four','预计一点到三点送达，他要到四点才下班。','他的手机没电了'],
      ['改到星期五下午送有什么问题？','上课前拿不到颜料','商店星期五下午关门','ten on Friday morning','课程在星期五上午开始，下午送到就太晚了。','公司没有这个选项'],
      ['第二条消息有什么实际用途？','确认可以取件，并提供取件码','让他重新选择配送时间','Show this code to the shop assistant','萨姆把消息保存在手机里，取件时向店员出示。','告诉他美术课改了时间']
    ]
  },
  'life-35':{
    title:'The Boat We Missed',
    paragraphs:[
      ['Last summer, my sister and I spent two days in a small town by a lake. On our first morning, we wanted to take a boat to an island. We got to the lake at nine, but the boat was already far from the shore.','去年夏天，我和姐姐在湖边小镇住了两天。第一天早晨，我们想坐船去一座小岛。九点到湖边时，船已经离岸很远了。'],
      ['I looked at the timetable on my phone. It was for Sunday. It was Saturday, and the first boat left half an hour earlier on Saturdays. The next one was at noon.','我看了一眼手机上的时刻表。那是星期天的时刻表。当天是星期六，而周六的第一班船会提前半小时出发。下一班要到中午。'],
      ['While we waited, we walked along the lake and found a small market. A woman there taught us how to make little boats out of paper. We made a blue one and a yellow one.','等船时，我们沿着湖边走，发现了一个小集市。一位女士教我们用纸折小船。我们折了一只蓝色的和一只黄色的。'],
      ['We finally got to the island after lunch. I still have my blue paper boat. It reminds me of the best part of the trip, before we even left the town.','午饭后我们终于到了岛上。我还留着那只蓝色的小纸船。它让我想起这次旅行最美好的时光，那时我们甚至还没离开小镇。']
    ],
    words:{'last summer':'去年夏天',island:'岛',already:'已经',shore:'岸边',timetable:'时刻表',earlier:'更早',noon:'中午',along:'沿着',taught:'教了',finally:'终于','reminds me of':'让我想起'},
    questions:[
      ['姐妹俩错过第一班船的主要原因是什么？','把周日的时刻表当成周六的用了','周六的船临时取消了','It was for Sunday','她们出行当天是星期六，周六的首班船比星期天早半小时。','在集市买东西耽误了时间'],
      ['下面哪组事件顺序正确？','错过船、学折纸船、登岛','学折纸船、错过船、登岛','While we waited','逛集市和折纸船发生在等下一班船的时候，午饭后才登岛。','错过船、登岛、学折纸船'],
      ['作者为什么一直留着纸船？','它让她想起等待时意外收获的乐趣','下次可以当作船票','the best part of the trip','她把还没离开小镇时的经历称为整趟旅程最美好的部分。','它是岛上买的纪念品']
    ]
  },
  'life-36':{
    title:'A Plan for Three',
    paragraphs:[
      ['On Friday evening, Ben, Sam and I meet to plan a day out. Ben wants to take photos by the sea. Sam wants to visit a new science museum. I have to be home by six on Sunday to have dinner with my family.','星期五晚上，本、萨姆和我碰面，商量周末出去玩一天。本想去海边拍照，萨姆想参观新开的科学博物馆。我星期天六点前得回家和家人吃饭。'],
      ['The last bus back from the beach gets to town at 6:30. There is an earlier bus at two, but that gives us only one hour at the beach. Ben looks at the weather report. “It’s going to rain on Sunday anyway.”','从海滩返回的末班车六点半到镇上。两点还有一班更早的车，但那样我们只能在海滩待一个小时。本看了看天气预报。“反正星期天要下雨。”'],
      ['The museum is only twenty minutes away by train. Tickets cost eight dollars each. On Sunday there is a free class about taking pictures of the night sky. Ben puts his camera in his bag.','博物馆坐火车只要二十分钟就能到。门票每人八美元。星期天那里有一节免费的夜空摄影课。本把相机放进了包里。'],
      ['We agree to meet at the station at nine on Sunday and bring our own lunch. Sam books three museum tickets. I send Mum a message. “I’ll be back at five. Can I help with dinner?”','我们约好星期天九点在车站见，自带午饭。萨姆订了三张博物馆门票。我给妈妈发了条消息。“我五点就回来。晚饭要我帮忙吗？”']
    ],
    words:{'a day out':'一日游','by the sea':'在海边',museum:'博物馆','by six':'最晚六点',beach:'海滩','weather report':'天气预报',each:'每人，各自',free:'免费的','night sky':'夜空','agree to':'同意，约定',own:'自己的',books:'预订'},
    questions:[
      ['为什么海边的末班车不适合米娅？','到镇上时已超过她回家的时间','她六点半才下班','gets to town at 6:30','米娅最晚六点要到家，末班车六点半才到镇上。','末班车只能坐两个人'],
      ['选博物馆怎样同时照顾了两个朋友的兴趣？','萨姆能参观，本能学摄影','两人都可以在海边拍照','a free class about taking pictures','萨姆原本就想参观博物馆，摄影课又适合喜欢拍照的本。','博物馆提供免费的晚饭'],
      ['三个人一共要花多少钱买门票和参加摄影课？','二十四美元','八美元','Tickets cost eight dollars each','each 表示每人。三张门票共二十四美元，摄影课免费。','三十二美元']
    ]
  }
}
