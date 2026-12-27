import type {TrainingLesson} from '../training'

// The quoted words identify one sentence, even if the paragraph is edited.
type Prompt = [locate:string,quote:string,question:string,answer:string,other:string,why:string]

export const prompts:Record<string,Prompt>={
  'A0:hello':['哪句是本回答莉莉的话？','Hello, Lily','这两句话是在做什么？','互相打招呼','互相道别','Good morning 和 Hello 都用来问好。冒号前是说话的人，逗号后是对方的名字。'],
  'A0:name':['哪句告诉你本的身份？','a student','把文字放在哪张卡片上最合适？','新同学的自我介绍卡','写给同学的生日贺卡','先问好，再说名字和学生身份，读完就知道对方是谁了。'],
  'A0:mood':['哪句说的是以前的感受？','was tired','心情发生了什么变化？','从疲惫到开心','从开心到疲惫','was 指过去，Now 把时间拉回现在。按时间顺序读，就能看出变化。'],
  'A0:friend':['哪句说明莉莉和说话人的关系？','my friend','有人问“她是谁”，你可以怎样回答？','She is my friend.','She is my sister.','my friend Lily 表示“我的朋友莉莉”。sister 指姐妹。'],
  'A0:home':['哪一句在请对方介绍自己？','Where are you','如果你来自中国，怎么接最后一句？',"I'm from China.",'Where are you from?','对方用 you 问你，回答时要换成 I。第一句就示范了怎么回答。'],
  'A0:meet':['哪一句里莉莉说出了自己的名字？',"I'm Lily",'最后一句为什么加 too？','本也很高兴认识对方','本还想再介绍一个人','莉莉先说 Nice to meet you。本在同一句话后加 too，表示自己也这样想。'],
  'A0:drinks':['哪句同时说到了两个人的饮品？','Tea for Ben','如果你来送饮品，咖啡应该给谁？','说话的人','本','for 后面接拿到饮品的人。me 指说话的人自己。'],
  'A0:likes':['哪句说的是家人的喜好？','My sister','给说话人准备饮料，选哪杯更合适？','一杯茶','一杯咖啡','I like 表示我喜欢，I don’t like 表示我不喜欢。最后一句换了人。'],
  'A0:milk':['哪句直接说了“我”的点单要求？','for me','两杯饮品要怎样区分？','茶不加奶，咖啡加奶','茶加奶，咖啡不加奶','without 表示不加，with 表示加。注意两个词后面都是 milk。'],
  'A0:cakes':['哪句把蛋糕分给了两个人？','One cake','谁分到的蛋糕多一块？','本','莉莉','莉莉一块，本两块。数字后面跟的 cake 或 cakes 说明数的是蛋糕。'],
  'A0:thanks':['哪句是店员追问顾客的？','Anything else','这段对话结束后，店员需要准备什么？','一杯茶','两杯茶','先看第一句点了什么。最后的 No, thank you. 是婉拒加点。'],
  'A0:order':['哪句特意说明朋友不要某种食物？','No cake','两个人一共需要几块蛋糕？','一块','两块','只有说话的人点了 a cake。朋友要茶，最后一句又确认她不要蛋糕。'],
  'A0:place':['哪句交代了莉莉在哪里？',"I'm at school",'两个人现在在同一个地方吗？','不在，莉莉在学校，本在咖啡店','在，两人都在学校','本最后回答 Yes，确认的是紧挨着的那个问题。'],
  'A0:time':['哪一句是本提出的时间？',"Eight o'clock",'莉莉最后说 See you at eight，说明什么？','她接受了这个时间','她要改时间','OK 表示同意，接着她又重复了本提出的八点。'],
  'A0:breakfast':['哪句提到了喝东西的地点？','drink milk','七点半的时候，按这份安排哪件事已经开始？','吃早饭','出门上学','seven 是七点，eight 是八点。七点半在这两个时间之间。'],
  'A0:travel':['哪句说了两个人一起做的事？','with Lily','放学后，两人用了同一种方式回家吗？','没有，一个坐车，一个步行','用了，两个人都走路','with Lily 只出现在上学的句子里。放学后的两句话分别说了两人的安排。'],
  'A0:reading':['哪句交代了看书的地点？','a book at home','哪项活动安排在公园里？','和本一起玩','独自在家看书','最后一句把 play with Ben 和 at the park 连在了一起。'],
  'A0:routine':['哪句说明吃完饭后先去哪里？','walk to the cafe','最后一句的 We 指谁？','说话的人和本','说话的人和店员','前一句说 I meet Ben，紧接着的 We 就指刚见面的这两个人。'],
  'A0:invite':['哪句说明了外面的天气？','cold outside','本为什么可能更想去咖啡店？','想找个暖和的室内地方','想在户外走得更久','本说外面冷，接着提出去咖啡店。把这两句话连起来看，就能推测原因。'],
  'A0:when':['哪句是莉莉提出新时间的问句？','tomorrow OK','这次见面最后怎么安排了？','推迟一天','直接取消','本先约今天，莉莉提出明天，最后本说 See you tomorrow，说明双方达成了一致。'],
  'A0:can':['哪句是在邀请对方加入？','Want to come','如果想让本也参加，可以怎么改？','改到星期天','仍然约在今天','把 can’t 和 can 对照着读。前者说今天不行，后者给出了可行的时间。'],
  'A0:meetup':['哪句提到了交通方式？','take the bus','两个人的行程顺序是怎样的？','车站见面，再乘车去公园','公园见面，再走到车站','meet at 是集合地点，to the park 表示要去的地方，together 说明会一起坐车。'],
  'A0:weather':['哪句交代了最后的出行选择？','take the bus','如果带了伞，原文能支持哪种推测？','可能可以步行去学校','雨一定会停','没有伞是不能步行的原因。带伞可能会改变出行选择，却不会改变天气。'],
  'A0:message':['哪一句在征求莉莉的意见？','What about you','末句的 there 指什么？','约好的咖啡店','约好的八点','there 代替地点。回看莉莉的建议，at the cafe 是地点，at eight 是时间。'],

  'A1:morning':['哪一句具体说了哥哥或弟弟的饮品配料？','milk and sugar','给两个人准备饮品，该怎么分？','我喝茶，兄弟喝加奶加糖的咖啡','我喝加奶的咖啡，兄弟喝茶','I 和 My brother 是两句不同的主语。with 后的配料只属于咖啡。'],
  'A1:clothes':['哪句交代了穿衬衫的地点？','at home','哪一项能确定？','睡衣摸起来很柔软','衬衫也是蓝色的','soft 和 warm 都在描述 pajamas。衬衫只明确说了 big。'],
  'A1:terrace':['哪句写了作者坐在哪里？','on a chair','这段文字主要描绘了什么？','作者和猫在露台上的日常','怎样给猫选一把椅子','第一句点明最喜欢的地方，后两句接着写人在那里做什么、猫在哪里。'],
  'A1:sky':['哪句同时说了不利条件和让人舒服的地方？','but the air','为什么天空灰蒙蒙的，作者还提议散步？','空气让人感觉不错','预报说马上出太阳','but 后面是积极的感受，紧接着就是散步的建议。'],
  'A1:milk':['哪句说了喜欢哪种奶？','almond milk','请按要求调一杯饮料，哪杯合适？','杏仁奶、少量冰、不加奶油','杏仁奶、不加冰、少量奶油','a little 修饰 ice，no 修饰 cream，顺序决定了该加和不该加的东西。'],
  'A1:taxi':['哪句是请司机停车的请求？','Please stop','司机应该找什么标志来停车？','一扇红门','一辆红车','red 紧挨着 door，near the red door 就是红门附近。'],
  'A1:size':['哪句表示点单结束了？',"That's all",'店员一共要准备几杯果汁？','两杯，一大一小','一杯，两人分享','第一杯给我，第二句的 a large one 又点了一大杯，one 承接 juice。'],
  'A1:table':['哪句提到了想先拿到什么？','a menu first','从整段来看，客人现在最可能在哪个环节？','刚到餐厅，准备看菜单','已经吃完，准备结账','要桌位、询问等候、索要菜单，都是用餐前的动作。'],
  'A1:bill':['哪句写出了两个人一起做的事？','ask for the check','接下来两人最可能做什么？','付账','刚开始找座位','the check 在餐厅里指账单。前文已经说了座位和点单。'],

  'A2:airport':['哪句要求称重？','on the scale','这段话最可能是谁对谁说的？','机场工作人员提醒旅客','酒店前台提醒住客','passport、ticket、suitcase 和 plane 放在一起，指向乘机这个场景。'],
  'A2:gate':['哪句说明为什么需要早点到？','Boarding starts early','十点到十点十五分之间最可能发生什么？','旅客正在登机或已登机','旅客才开始出发去机场','十点前就要到登机口，而且今天提前登机。起飞时间不能当作抵达时间。'],
  'A2:hotel':['哪句提供了查询预订所需的信息？','under Lee','若前台想满足客人的要求，哪种调整最有用？','换到远离电梯的房间','把预订延长到五晚','客人先说想安静些，再提到电梯，说明问题更可能出在位置上。'],
  'A2:checkout':['哪句说明了离店的时间要求？','by eleven','上午九点半去吃早饭、十点半退房，时间合适吗？','两项都合适','赶得上早餐，但退房晚了','早餐供应到十点，退房最迟十一点。要分别对照两个截止时间。'],
  'A2:subway':['哪句告诉乘客需要坐几站？','after two stops','下列哪张便签最能帮助朋友抵达目的地？','三号线坐两站，从南口出站后直走','二号线坐三站，从南口出站后直走','three 跟着 line 表示线路，two 修饰 stops 表示站数。'],
  'A2:pay':['哪句说了插卡的时机？','insert your card','这段对话的前两句和后两句有什么不同？','顾客先询问，店员再给出指引','店员先询问，顾客再教店员收款','前两句的 I 是要付款的人，最后的 We 是会叫号的店家。'],
  'A2:tour':['哪句说明了午饭和参观的先后顺序？','lunch afterwards','现在是十点整，按通知应在几点到前台？','十点半','十一点半','in thirty minutes 指从现在算起半小时。后面的活动发生在集合以后。'],
  'A2:beach':['哪句确认了见面时间？','meet at noon','明天天气晴朗，最符合原计划的安排是什么？','中午见面，下午去海滩','中午见面，下午逛商店','购物是由 If it rains 引出的备用方案。没有下雨就按原计划去海滩。'],
  'A2:security':['哪句说明了护照现在的位置？','in her bag','为什么过安检前要找姐姐？','需要拿回自己的护照','需要把姐姐送到登机口','it 指前一句中找不到的 passport。护照在姐姐包里，碰面就能取回。'],

  'B1:commute':['哪句交代了以前通勤时遇到的问题？','traffic was slow','哪个标题最能概括这段经历？','换一种方式上班，收获运动和新发现','公交改线后，街区开了更多商店','used to 和 Now 对比过去和现在，最后一句说明了改变的收获。'],
  'B1:flowers':['哪句交代了拍摄设备对照片的影响？','made them brighter','从叙述顺序看，作者对照片的判断如何变化？','先怀疑，再根据细节和解释调整判断','先相信，后来确认整张照片是假的','At first glance 只代表第一印象。蜜蜂和朋友的解释都让第一印象受到质疑。'],
  'B1:winter':['哪句把身体的不适和心情并列起来？',"couldn't stop laughing",'作者回忆这次经历时，最突出的感受是什么？','虽然湿透了，但很开心','弄湿了外套，始终感到后悔','but 后的 couldn’t stop laughing 突出乐趣。收尾的热毛巾让故事更温暖。'],
  'B1:moving':['哪句说明出发前作者误以为会去做什么？','going on vacation','最终哪种感受最符合作者的经历？','告别朋友后需要时间重新适应','假期结束后马上回到了老朋友身边','missed my old friends 和 took a while 连起来，写出了搬家带来的适应过程。'],
  'B1:uniform':['哪句给出了作者自己的偏好？','I prefer','为什么作者特别提到冬天？','天冷时能选择穿长裤更有用','冬天两所学校都会取消校服','前一句提到可以选择长裤。especially 把读者的注意力引到这个选择最有价值的季节。'],
  'B1:nerves':['哪句解释了父母无法留下来的原因？','had to teach','作者的心情经历了怎样的变化？','从紧张到自在','从自在到更加焦虑','first day 和 By lunchtime 构成时间线，anxious 和 comfortable 对应前后两种心情。'],
  'B1:comments':['哪句说明了作者向说话人提出的请求？','asking the speaker','这段经历最能说明哪种学习方法的价值？','指出具体困难，再争取有针对性的帮助','避免提问，只把整段内容重复很多遍','作者指出漏听的部分，对方给了慢速示例，最终听出了差别。'],
  'B1:directions':['哪句说明地图给人的印象可能有误？','looks short','最后提到的十分钟指哪段路程？','出站之后的步行路段','从起点到终点全程步行','That part 就近指代上一句出站后的路线。全文开头说全程步行需要五十分钟。'],
  'B1:belong':['哪句比较了邀请和指南对作者的帮助？','any guidebook','邻居的邀请为什么格外重要？','让作者有机会和别人共度周末','帮作者解决了通勤的交通问题','周末的孤独最难熬，邻居的野餐邀请恰好给了作者参与社交的机会。'],

  'B2:childhood':['哪句对比了现在的户外活动和日程安排？','another appointment','作者最终怀念的更可能是什么？','可以随心消磨时间的心态','每周至少一次规划好的远足','开篇 carefree 和结尾 without feeling guilty 相互呼应。连散步都像预约，说明自由感已经改变。'],
  'B2:accent':['哪句举例说明重音变化可能导致误听？','fifteen sound like fifty','两位学员朗读通知，教练会优先认可哪一种？','带地方口音，但时间和日期都听得清楚','语调非常像老师，但听众弄错了日期','两次录音把声音的熟悉程度与关键信息的清晰度分开，后者才是当前优先目标。'],
  'B2:shadowing':['哪句介绍了跟读的具体做法？','a slight delay','如果作者想弥补现有练习的局限，你会建议加哪项训练？','针对陌生问题即兴作答','继续只模仿录音的停顿','作者已经能模仿节奏，最后一句强调真实对话中的回应需要单独练习。'],
  'B2:network':['哪句同时交代了个人偏好和业务需要？','most of my clients','作者现在想在什么之间取得平衡？','保留客户来源，同时减少平台消耗','完全退出平台，同时增加每日发帖量','每周一条有用的帖子保留了曝光，忽略其余动态则限制了使用时间。'],
  'B2:motivation':['哪句写出了兴趣被激发的具体契机？','A funny exchange','作者的例子能支持多大的结论？','有些人会在实际使用后才产生兴趣','所有人学语言都只能靠工作压力','In my case 限定了适用范围。个人经历能反驳“必须先有兴趣”，却不能证明人人都一样。'],
  'B2:pets':['哪句用具体行为纠正了大家对宠物鸡的想象？','followed me around','哪种描述最符合作者现在的态度？','喜欢动物，也会顾及养宠物对他人的影响','认为住在农场才可以养宠物','对鸡的回忆、养鹦鹉的愿望和志愿服务都表现了喜爱，担心噪音则体现了顾虑。'],
  'B2:spread':['哪句用一连串动作说明了花生酱的用途？','stir it into','第二句和首句是什么关系？','用三种吃法支持首句的概括','用三种吃法反驳首句的概括','versatile 是概括。spread、stir 和 use 分别引出实例，让这个概括更具体。'],
  'B2:hourly':['哪句交代了作者最初估算的金额包含什么？','weekend bonus','要公平比较两个职位的收入，哪种做法更可靠？','核实固定工时以及奖金的适用条件','按含奖金时薪和最忙一周的工时估算','预估时薪含奖金，实际工时又有波动。只看最忙时的收入很可能高估月薪。'],
  'B2:correction':['哪句明确说明了可以当场打断对话的条件？','if a misunderstanding blocked the conversation','根据新规则，同伴用错了时态但意思很清楚，应该怎样处理？','等谈话结束后再提醒','立刻打断并要求重说','只有误解阻碍交流时才可以立即打断。意思清楚的小错误可以留到最后。'],

  'C1:register':['哪句直接描述了过度解释的代价？','explains every reference','哪种主持方式最符合作者的主张？','判断新听众需要哪些背景，也给推断语气留空间','每遇到反讽就完整解释，尽量消除所有歧义','追问能帮助新听众，Yet 引出的代价又限制了追问的频率。因此主持人需要权衡。'],
  'C1:group':['哪句反映出作者选择了合适的提问时机？','waited for a lull','作者没听懂笑话，问题最可能出在哪里？','缺少同事们共享的项目经历','不知道 again 的字面意思','作者明确说每个词都懂。后来补充的项目延期背景，才让这句老梗变得可以理解。'],
  'C1:captions':['哪句交代了作者如何安排第一次观看和重播？','first attempt','按作者的思路，如果一看文字就明白了笑点，应优先做什么？','重听那一句，找出没有辨认出来的声音','跳过录音，只去查与笑点有关的典故','文字已经足以理解含义，困难更可能出在辨音上。重听具体片段有助于把声音和文字对应起来。'],
  'C1:accents':['哪句交代了学员回应请求前必须做的事？','before replying','前两句把熟悉的声音先后说成 anchor 和 liability，目的是什么？','指出同一种依赖在不同阶段的利弊','证明熟悉的声音在任何阶段都有害','语流切分阶段需要参照，工作场景需要适应不同声音。however 标出了评价发生变化的条件。'],
  'C1:adults':['哪句说明作者从什么时候开始理解大人的谈话？','started working','如果把大人的餐桌换成职场，文中“有了座位”最接近什么？','获得正式成员身份','已经完全理解同事的共同经历','作者很早就获得了入席资格，之后才产生归属感。类比时也要保留形式和体验之间的时间差。'],
  'C1:concerts':['哪句指出了票价以外的额外成本？','train fare','为什么作者在开头强调两人都没听过现场演唱会？','说明双方判断都缺少亲身体验，为后面的尝试铺垫','说明两人已经验证过小型演出的效果','首句的 expectations 和末句的 test both predictions 相呼应，整个决定是在用体验检验预期。'],
  'C1:tradeoff':['哪句说明轮班者什么时候才有稳定的团聚机会？','official day off','最后关于住得更近的猜想，最可能基于什么考虑？','距离缩短可能减轻轮班者安排团聚的困难','距离缩短肯定会使两人放弃家庭传统','弟弟受时间限制更多，住得近可能让短暂聚会更容易。suspect 也表明这仍是推测。'],
  'C1:belief':['哪句具体提出了下一步需要追问的内容？','gifts appeared','更富想象力这一解释在论证中起了什么作用？','展示一个有吸引力但证据不足的推论','作为已经验证的结论结束讨论','tempting 引出容易接受的解释，随后作者转向更谨慎的理解，并提出还需要哪些信息。'],
  'C1:evidence':['哪句说明后续采访完成前会如何介绍这期节目？','Until then','第一版标题的问题主要出在哪里？','把有限的猜测写成对整个群体的确定判断','没有充分概括主持人对录音质量的评价','tentative 和 entire group 形成反差。原有材料无法支持标题所声称的范围和确定性。']
}

// Checkpoint decks review the entire level. Add glosses for the new passage itself.
const extra:Record<string,string[][]>={
  bill:[['order','点餐'],['check','账单'],['together','一起']],
  security:[['security','安检'],['information desk','问讯处'],['agree','商定']],
  belong:[['expected','原以为'],['quiet','安静的'],['neighbor','邻居'],['invitation','邀请'],['guidebook','指南']],
  correction:[['instant','即时的'],['rehearsing','排练'],['interrupt','打断'],['misunderstanding','误解'],['minor','小的、次要的'],['volunteered','主动提出'],['accuracy','准确度']],
  evidence:[['headline','标题'],['concise','简洁的'],['tentative','试探性的'],['claim','断言'],['discomfort','不适'],['commissioned','委托安排'],['ritual','仪式'],['custom','习俗']]
}

export function prepareReading(lesson:Pick<TrainingLesson,'code'|'id'|'en'|'zh'|'read'|'words'>){
  const {code,id,en,zh,read,words}=lesson
  const [locate,quote,question,answer,other,why]=prompts[code+':'+id]
  const sentences=en.split(/(?<=[.!?]”?)\s+/)
  const translations=zh.split(/(?<=[。？！])\s*/)
  const evidence=sentences.findIndex(text=>text.includes(quote))
  const terms=new Map([...words,...(extra[id] || [])].map(([word,meaning])=>[word.toLowerCase(),{word,meaning}]))
  const pattern=new RegExp('\\b('+[...terms.keys()].sort((a,b)=>b.length-a.length).join('|')+')\\b','gi')
  const lines=sentences.map((text,i)=>({
    text,translation:translations.length===sentences.length?translations[i]:'',
    parts:text.split(pattern).map((part,j)=>({part,term:j%2?terms.get(part.toLowerCase()):undefined}))
  }))
  const numbers=sentences.map((_,i)=>'第 '+(i+1)+' 句')
  const detail=read[3].replace(/。[^。]*视频[^。]*。/,'。')
  const tasks=[
    {name:'读懂内容',question:read[0],answer:read[1],options:read.slice(1,3),why:detail},
    {name:'定位原句',question:locate,answer:numbers[evidence],options:numbers,why:'留意「'+quote+'」。'},
    {name:'联系上下文',question,answer,options:[answer,other],why}
  ]
  return {lines,evidence,tasks}
}
