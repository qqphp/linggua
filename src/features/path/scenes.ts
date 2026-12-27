import type {Topic} from './units'

interface Scene {
  read:Topic['read']
  translation:string
  words:[term:string,meaning:string][]
  write:Topic['write']
}

export const scenes:Record<string,Scene>={
  hello:{
    read:['Lily: Good morning, Ben!\nBen: Hello, Lily!','两人什么时候见面？','早上','晚上','Lily 用 Good morning 问好。Ben 的 Hello 在任何时间都可以用。'],
    translation:'莉莉：早上好，本！\n本：你好，莉莉！',words:[['Good','好的'],['morning','早晨'],['Hello','你好']],
    write:['用两个单词写「早上好」。','Good morning!']
  },
  name:{
    read:['Hello! My name is Ben. I am a student.','这张名片是谁的？','本的','莉莉的','My name is 和 I am 都能用来介绍名字。'],
    translation:'你好！我的名字是本。我是一名学生。',words:[['My','我的'],['name','名字'],['student','学生']],
    write:['用 My name is 介绍自己叫本（Ben）。','My name is Ben.']
  },
  mood:{
    read:['I was tired. Now I am happy.','我现在怎么样？','很开心','很累','Now 指现在。第一句的 was 表示过去。'],
    translation:'我之前很累。现在我很开心。',words:[['tired','累的'],['Now','现在'],['happy','开心的']],
    write:['用 Now 开头，告诉朋友「现在我很开心」。','Now I am happy.',"Now I'm happy."]
  },
  friend:{
    read:['This is my friend Lily. These flowers are for her.','花是给谁的？','莉莉','说话的人','her 指刚刚提到的莉莉。for her 表示给她。'],
    translation:'这是我的朋友莉莉。这些花是给她的。',words:[['friend','朋友'],['flowers','花（复数）'],['her','她（宾格）']],
    write:['用 This is 介绍「这是我的朋友本（Ben）」。','This is my friend Ben.']
  },
  home:{
    read:["I'm from China. My friend Ben is from Canada. Where are you from?",'本来自哪里？','加拿大','中国','第二句的 Ben is from 后面跟着 Canada。'],
    translation:'我来自中国。我的朋友本来自加拿大。你来自哪里？',words:[['from','来自'],['Canada','加拿大'],['Where','哪里']],
    write:['用 Where 开头，问「你来自哪里？」','Where are you from?']
  },
  meet:{
    read:["Ben: Hello! I'm Ben.\nLily: Nice to meet you, Ben! I'm Lily.\nBen: Nice to meet you, too.",'谁先介绍了自己？','本','莉莉','第一行的 I’m Ben 是本的自我介绍。最后的 too 表示「也」。'],
    translation:'本：你好！我是本。\n莉莉：很高兴认识你，本！我是莉莉。\n本：我也很高兴认识你。',words:[['Nice','愉快的'],['meet','见面、认识'],['too','也']],
    write:['回应「我也很高兴认识你」，末尾用 too。','Nice to meet you, too.']
  },
  drinks:{
    read:['I want coffee. Ben wants tea. Tea for Ben and coffee for me, please.','谁要茶？','本','我','Tea for Ben 表示茶是给本的。主语换成 Ben，want 后加 s。'],
    translation:'我想喝咖啡。本想喝茶。请给本一杯茶，给我一杯咖啡。',words:[['want','想要'],['coffee','咖啡'],['tea','茶']],
    write:['用 want 表达「我想喝茶」。','I want tea.']
  },
  likes:{
    read:["I like to drink tea at home. I don't like coffee. My sister likes coffee.",'我喜欢在家喝什么？','茶','咖啡','第一句 drink 后是 tea。最后一句喜欢咖啡的是妹妹。'],
    translation:'我喜欢在家喝茶。我不喜欢咖啡。我妹妹喜欢咖啡。',words:[['like','喜欢'],['drink','喝'],['sister','姐妹']],
    write:['用 like to 写「我喜欢喝茶」。','I like to drink tea.']
  },
  milk:{
    read:['Tea without milk for me, please. Ben likes coffee with milk. Can I have some milk for him?', '谁需要牛奶？','本','我','without 表示不加。him 指本，最后一句是在替他要牛奶。'],
    translation:'请给我不加奶的茶。本喜欢加奶的咖啡。可以给他一点牛奶吗？',words:[['without','不带、没有'],['milk','牛奶'],['some','一些']],
    write:['用 Can I have 开头，礼貌地要一点茶，末尾加 please。','Can I have some tea, please?']
  },
  cakes:{
    read:['A table for two, please. One cake for Lily and two cakes for Ben. Three cakes, please!', '一共要几块蛋糕？','三块','两块','table for two 是两人桌。one 加 two，一共是 three。'],
    translation:'请给我们一张两人桌。一块蛋糕给莉莉，两块给本。请给我们三块蛋糕！',words:[['table','桌子'],['two','二'],['Three','三']],
    write:['用英文数字点三块蛋糕，别忘了 please。','Three cakes, please.']
  },
  thanks:{
    read:['Lily: A cup of tea, please.\nBen: Anything else?\nLily: No, thank you.', '莉莉还需要什么？','不用别的了','再来一杯茶','听到 Anything else 后，No 表示不再加点。'],
    translation:'莉莉：请给我一杯茶。\n本：还需要别的吗？\n莉莉：不用了，谢谢。',words:[['cup','杯子'],['Anything else','还要别的吗'],['thank you','谢谢你']],
    write:['你是店员，用两个单词问「还需要别的吗？」','Anything else?']
  },
  order:{
    read:["I would like a cup of coffee and a cake. My friend would like tea. No cake for her.",'哪份是朋友的订单？','只要茶','咖啡和蛋糕','第二句开始才是朋友的订单。No cake for her 表示她不要蛋糕。'],
    translation:'我想要一杯咖啡和一块蛋糕。我的朋友想要茶。她不要蛋糕。',words:[['would like','想要（礼貌说法）'],['a cup of','一杯'],['cake','蛋糕']],
    write:['用 I would like 写「我想要一杯茶和一块蛋糕」。','I would like a cup of tea and a cake.',"I'd like a cup of tea and a cake."]
  },
  place:{
    read:["Ben: Are you at home?\nLily: No, I'm at school. Are you at the cafe?\nBen: Yes!",'谁在咖啡店？','本','莉莉','莉莉说自己在学校。本用 Yes 回答了她的第二个问题。'],
    translation:'本：你在家吗？\n莉莉：不，我在学校。你在咖啡店吗？\n本：对！',words:[['home','家'],['school','学校'],['cafe','咖啡店']],
    write:['用 Are 开头，问「你在家吗？」','Are you at home?']
  },
  time:{
    read:["Lily: What time works for you?\nBen: Eight o'clock.\nLily: OK. See you at eight!",'最后定在几点？','八点','七点','What time works for you 是在问你几点方便。两人都说了 eight。'],
    translation:'莉莉：你几点方便？\n本：八点。\n莉莉：好。八点见！',words:[['What time','什么时间'],['Eight','八'],["o'clock",'……点整']],
    write:['用 See you 表达「七点见」，数字用英文写。','See you at seven.',"See you at seven o'clock."]
  },
  breakfast:{
    read:['I eat breakfast at seven. I drink milk at home. At eight I go to school.','我什么时候出门上学？','八点','七点','最后一句的 At eight 放在句首，说的是上学的时间。'],
    translation:'我七点吃早饭。我在家喝牛奶。八点我去上学。',words:[['eat','吃'],['breakfast','早餐'],['seven','七']],
    write:['先说吃早饭，再加时间，写「我八点吃早饭」。','I eat breakfast at eight.',"I eat breakfast at eight o'clock."]
  },
  travel:{
    read:['I walk to school with Lily. After school I take the bus home. Lily walks home.','放学后我怎样回家？','坐公交车','和莉莉走路','After school 表示放学后。最后的 walks home 说的是莉莉。'],
    translation:'我和莉莉走路上学。放学后我乘公交车回家。莉莉走路回家。',words:[['walk','步行'],['After','在……之后'],['take the bus','乘公交车']],
    write:['用 take the bus 写「我坐公交车回家」。home 前不加 to。','I take the bus home.']
  },
  reading:{
    read:['After school I like to read. I read a book at home. On Sunday I play with Ben at the park.', '星期天我和谁一起玩？','本','莉莉','On Sunday 是星期天。play with 后接一起玩的人。'],
    translation:'放学后我喜欢阅读。我在家读一本书。星期天我和本在公园玩。',words:[['read','阅读'],['book','书'],['Sunday','星期天']],
    write:['用 like to 写「我喜欢在家看书」。','I like to read at home.']
  },
  routine:{
    read:['I eat at seven. Then I walk to the cafe. I meet Ben there at eight. We go to school together.','我在哪里见到本？','咖啡店','学校','there 指上一句的 the cafe。见到本之后才一起去学校。'],
    translation:'我七点吃饭。然后我走去咖啡店。我八点在那里见到本。我们一起去上学。',words:[['Then','然后'],['there','在那里'],['together','一起']],
    write:['分两句写「我七点吃饭。然后我走去咖啡店。」第二句用 Then 开头。','I eat at seven. Then I walk to the cafe.','I eat at seven. Then I walk to the café.']
  },
  invite:{
    read:["Lily: Let's go to the park.\nBen: It's cold outside. Let's go to the cafe.\nLily: Good idea!",'两人同意去哪里？','咖啡店','公园','Good idea 表示同意本刚提出的建议。'],
    translation:'莉莉：我们去公园吧。\n本：外面很冷。我们去咖啡店吧。\n莉莉：好主意！',words:[['park','公园'],['cold','冷的'],['Good idea','好主意']],
    write:['先说「好主意！」再用 Let’s 提议去公园。',"Good idea! Let's go to the park."]
  },
  when:{
    read:["Ben: Let's meet today.\nLily: I'm busy today. Is tomorrow OK?\nBen: Yes. See you tomorrow!",'为什么改到明天？','莉莉今天忙','本今天累了','I’m busy today 是莉莉说明原因。最后本同意明天见。'],
    translation:'本：今天见吧。\n莉莉：我今天很忙。明天可以吗？\n本：好。明天见！',words:[['today','今天'],['busy','忙的'],['tomorrow','明天']],
    write:['先写「我今天很忙。」再用 See you 告别，约明天见。',"I'm busy today. See you tomorrow!",'I am busy today. See you tomorrow!']
  },
  can:{
    read:["Lily: We are going to the park. Want to come?\nBen: Sorry, I can't come today. I can come on Sunday.",'本什么时候能来？','星期天','今天','第一个 can’t 是否定，第二个 can 表示可以。'],
    translation:'莉莉：我们要去公园。想一起来吗？\n本：抱歉，我今天来不了。我星期天能来。',words:[['Sorry','对不起'],["can't",'不能'],['come','来']],
    write:['用 can 写「我星期天能来」。星期前用 on。','I can come on Sunday.']
  },
  meetup:{
    read:["Come with me to the park. Let's meet at the bus stop at seven. We can take the bus together.",'出发前约在哪里见？','公交车站','公园','公园是目的地。meet at 后面的 the bus stop 才是见面地点。'],
    translation:'跟我去公园吧。我们七点在公交车站见。我们可以一起乘公交。',words:[['with me','和我一起'],['bus stop','公交车站'],['can','能、可以']],
    write:['用 Let’s meet 约八点在公交车站见。先写地点，再用英文写时间。',"Let's meet at the bus stop at eight."]
  },
  weather:{
    read:["It's raining today. I can't walk to school because I don't have an umbrella. I take the bus.",'下雨时为什么不能走路上学？','没有伞','没有时间','because 后面才是具体原因，don’t have an umbrella 表示没有伞。'],
    translation:'今天在下雨。我不能走路上学，因为我没有伞。我坐公交车。',words:[['raining','在下雨'],['because','因为'],['umbrella','雨伞']],
    write:['先写我坐公交车，再用 because 说明正在下雨。',"I take the bus because it's raining.",'I take the bus because it is raining.']
  },
  message:{
    read:["Ben: I can come tomorrow. What about you?\nLily: Tomorrow is fine. Let's meet at the cafe at eight.\nBen: Great! See you there.",'两人最终怎样安排？','明天八点在咖啡店见','今天八点在公园见','Tomorrow is fine 确认日期。两处 at 分别引出地点和时间。'],
    translation:'本：我明天能来。你呢？\n莉莉：明天可以。我们八点在咖啡店见吧。\n本：太好了！到时见。',words:[['What about you','你呢'],['fine','可以的'],['Great','太好了']],
    write:['先写「我明天能来。」再用 What about 问「你呢？」','I can come tomorrow. What about you?']
  }
}
