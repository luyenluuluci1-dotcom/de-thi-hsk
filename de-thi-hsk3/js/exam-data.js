/**
 * Toàn bộ dữ liệu đề thi HSK 3 (v2.0) (80 câu + ví dụ + đáp án)
 */
window.HSK3_EXAM_DATA = {
  meta: {
    code: "HSK3",
    organization: "国家汉办 / 孔子学院总部 编制",
    rulesZh: [
      "一、HSK（三级）分三部分：1. 听力（40 题，约 35–36 分钟）；2. 阅读（30 题，30 分钟）；3. 书写（10 题，15 分钟）。",
      "二、在线考试直接作答，听力部分限时 36 分钟（不再额外增加纸质答题卡填涂时间）。",
      "三、全部考试约 85 分钟（含考生填写个人信息时间约 5 分钟）。"
    ],
    rulesVi: [
      "Mỗi phần thi có đồng hồ đếm ngược riêng. Khi hết giờ hoặc bấm chuyển sang phần kế tiếp, bạn KHÔNG thể quay lại phần thi trước.",
      "Phần Nghe giới hạn 36 phút, không có thanh tua lại; bạn có thể bấm Tạm dừng (暂停) hoặc chỉnh tốc độ (1.0x–2.0x), nhưng đồng hồ đếm ngược vẫn tiếp tục chạy.",
      "Sau khi bấm Nộp bài và Xem kết quả, hệ thống sẽ chấm điểm ngay lập tức theo thang 300 (đạt từ 180) và hiển thị đáp án đúng cho các câu sai."
    ]
  },

  listening: {
    part1: {
      title: "第一部分",
      subtitle: "第 1–10 题 · 听对话，选择与对话内容一致的图片",
      groups: [
        {
          id: "l1_1_5",
          rangeLabel: "第 1–5 题",
          options: ["A", "B", "C", "D", "E", "F"],
          images: {
            A: "assets/images/q1_5_A.webp",
            B: "assets/images/q1_5_B.webp",
            C: "assets/images/q1_5_C.webp",
            D: "assets/images/q1_5_D.webp",
            E: "assets/images/q1_5_E.webp",
            F: "assets/images/q1_5_F.webp"
          },
          example: {
            lines: [
              "男：喂，请问张经理在吗？",
              "女：他正在开会，您半个小时以后再打，好吗？"
            ],
            answer: "D"
          },
          questions: [
            { id: 1, answer: "A" },
            { id: 2, answer: "E" },
            { id: 3, answer: "C" },
            { id: 4, answer: "F" },
            { id: 5, answer: "B" }
          ]
        },
        {
          id: "l1_6_10",
          rangeLabel: "第 6–10 题",
          options: ["A", "B", "C", "D", "E"],
          images: {
            A: "assets/images/q6_10_A.webp",
            B: "assets/images/q6_10_B.webp",
            C: "assets/images/q6_10_C.webp",
            D: "assets/images/q6_10_D.webp",
            E: "assets/images/q6_10_E.webp"
          },
          example: null,
          questions: [
            { id: 6, answer: "D" },
            { id: 7, answer: "C" },
            { id: 8, answer: "E" },
            { id: 9, answer: "B" },
            { id: 10, answer: "A" }
          ]
        }
      ]
    },

    part2: {
      title: "第二部分",
      subtitle: "第 11–20 题 · 听句子，判断对（√）错（×）",
      examples: [
        {
          script: "为了让自己更健康，他每天都花一个小时去锻炼身体。",
          statement: "他希望自己很健康。",
          answer: "√"
        },
        {
          script: "今天我想早点儿回家。看了看手表，才 5 点。过了一会儿再看表，还是 5 点，我这才发现我的手表不走了。",
          statement: "那块儿手表不是他的。",
          answer: "×"
        }
      ],
      questions: [
        { id: 11, statement: "空调的声音太大。", answer: "×" },
        { id: 12, statement: "今天天气很冷。", answer: "√" },
        { id: 13, statement: "王经理是北方人。", answer: "×" },
        { id: 14, statement: "运动会还没举行。", answer: "×" },
        { id: 15, statement: "爸爸去上班了。", answer: "×" },
        { id: 16, statement: "他在眼镜店里。", answer: "√" },
        { id: 17, statement: "关心朋友的办法很多。", answer: "√" },
        { id: 18, statement: "她越来越漂亮了。", answer: "×" },
        { id: 19, statement: "校长的猫喜欢在椅子上睡觉。", answer: "√" },
        { id: 20, statement: "他是老师。", answer: "√" }
      ]
    },

    part3: {
      title: "第三部分",
      subtitle: "第 21–30 题 · 听短对话，选择正确答案",
      example: {
        lines: [
          "男：小王，帮我开一下门，好吗？谢谢！",
          "女：没问题。您去超市了？买了这么多东西。",
          "问：男的想让小王做什么？"
        ],
        options: { A: "开门", B: "拿东西", C: "去超市买东西" },
        answer: "A"
      },
      questions: [
        { id: 21, options: { A: "骑车", B: "坐船", C: "坐地铁" }, answer: "A" },
        { id: 22, options: { A: "饿了", B: "很难过", C: "身体不舒服" }, answer: "C" },
        { id: 23, options: { A: "旅游", B: "开会", C: "参加比赛" }, answer: "A" },
        { id: 24, options: { A: "考试结束了", B: "她在看电视", C: "表演要开始了" }, answer: "C" },
        { id: 25, options: { A: "水果", B: "羊肉", C: "鸡蛋" }, answer: "A" },
        { id: 26, options: { A: "一般", B: "不便宜", C: "不好看" }, answer: "B" },
        { id: 27, options: { A: "女儿", B: "同学", C: "同事" }, answer: "B" },
        { id: 28, options: { A: "洗手间", B: "图书馆", C: "办公室" }, answer: "A" },
        { id: 29, options: { A: "变瘦", B: "去找丈夫", C: "休息一个月" }, answer: "A" },
        { id: 30, options: { A: "在卖报纸", B: "有张旧地图", C: "想去世界公园" }, answer: "B" }
      ]
    },

    part4: {
      title: "第四部分",
      subtitle: "第 31–40 题 · 听长对话，选择正确答案",
      example: {
        lines: [
          "女：晚饭做好了，准备吃饭了。",
          "男：等一会儿，比赛还有三分钟就结束了。",
          "女：快点儿吧，一起吃，菜冷了就不好吃了。",
          "男：你先吃，我马上就看完了。",
          "问：男的在做什么？"
        ],
        options: { A: "洗澡", B: "吃饭", C: "看电视" },
        answer: "C"
      },
      questions: [
        { id: 31, options: { A: "哭了", B: "生病了", C: "在想问题" }, answer: "C" },
        { id: 32, options: { A: "洗脸", B: "买药", C: "打扫房间" }, answer: "C" },
        { id: 33, options: { A: "教室", B: "医院", C: "饭馆儿" }, answer: "C" },
        { id: 34, options: { A: "手表", B: "手机", C: "照相机" }, answer: "B" },
        { id: 35, options: { A: "学得快", B: "吃得太饱", C: "喜欢小动物" }, answer: "A" },
        { id: 36, options: { A: "电脑坏了", B: "害怕没考好", C: "没完成作业" }, answer: "B" },
        { id: 37, options: { A: "用错词语了", B: "少了两个人", C: "两个人的名字相同" }, answer: "B" },
        { id: 38, options: { A: "在西边", B: "是白色的", C: "里面有只小狗" }, answer: "B" },
        { id: 39, options: { A: "公司", B: "家里", C: "出租车上" }, answer: "A" },
        { id: 40, options: { A: "云", B: "黑板", C: "面条儿" }, answer: "A" }
      ]
    }
  },

  reading: {
    part1: {
      title: "第一部分",
      subtitle: "第 41–50 题 · 为下面的句子选择相匹配的句子",
      groups: [
        {
          id: "r1_41_45",
          rangeLabel: "第 41–45 题",
          pool: {
            A: "这是一年级的数学题？这么难！",
            B: "那是我叔叔去年送我的生日礼物。",
            C: "跑完一万米后，你觉得怎么样？",
            D: "好的，如果没什么其他事，我一定去。",
            E: "当然。我们先坐公共汽车，然后换地铁。",
            F: "你妹妹也爱看体育节目啊？"
          },
          example: { prompt: "你知道怎么去那儿吗？", answer: "E" },
          questions: [
            { id: 41, prompt: "这个帽子真可爱，你在哪儿买的？", answer: "B" },
            { id: 42, prompt: "是的，特别是足球比赛，她喜欢踢足球。", answer: "F" },
            { id: 43, prompt: "又渴又累，腿也疼。", answer: "C" },
            { id: 44, prompt: "这个周末大家都去唱歌，你和我们一起去？", answer: "D" },
            { id: 45, prompt: "你认真点儿，其实很简单。", answer: "A" }
          ]
        },
        {
          id: "r1_46_50",
          rangeLabel: "第 46–50 题",
          pool: {
            A: "东边有一家，但是要到 9 点才开门。",
            B: "放心吧，我不会忘记的。",
            C: "你等我一下，我换件衬衫就来。",
            D: "姐姐，这个词是什么意思啊？",
            E: "孩子，遇到问题时，你应该想办法去解决。"
          },
          example: null,
          questions: [
            { id: 46, prompt: "你总是这么慢，快 7 点了，要迟到了。", answer: "C" },
            { id: 47, prompt: "宾馆附近有银行吗？", answer: "A" },
            { id: 48, prompt: "你出去的时候，记得把灯关上。", answer: "B" },
            { id: 49, prompt: "不能只是着急和生气。", answer: "E" },
            { id: 50, prompt: "我也不知道，你去查一下字典吧。", answer: "D" }
          ]
        }
      ]
    },

    part2: {
      title: "第二部分",
      subtitle: "第 51–60 题 · 选词填空",
      groups: [
        {
          id: "r2_51_55",
          rangeLabel: "第 51–55 题",
          isDialogue: false,
          pool: {
            A: "有名",
            B: "变化",
            C: "季节",
            D: "只",
            E: "声音",
            F: "瘦"
          },
          example: { text: "她说话的（ E ）多好听啊！", answer: "E" },
          questions: [
            { id: 51, before: "这个城市已经有 900 多年的历史了，非常（", after: "）。", answer: "A" },
            { id: 52, before: "因为工作比较忙，小李最近（", after: "）了很多。", answer: "F" },
            { id: 53, before: "春、夏、秋、冬，你最喜欢哪个（", after: "）？", answer: "C" },
            { id: 54, before: "你阿姨的（", after: "）真大，我几乎没认出她来。", answer: "B" },
            { id: 55, before: "从我们学校坐公共汽车去火车站，（", after: "）需要 10 分钟。", answer: "D" }
          ]
        },
        {
          id: "r2_56_60",
          rangeLabel: "第 56–60 题",
          isDialogue: true,
          pool: {
            A: "刷牙",
            B: "太阳",
            C: "一共",
            D: "爱好",
            E: "借",
            F: "新鲜"
          },
          example: {
            lines: ["A：你有什么（ D ）？", "B：我喜欢体育。"],
            answer: "D"
          },
          questions: [
            {
              id: 56,
              speakerBlank: "A",
              lineA: { before: "音乐会的门票我放在桌子上了，（", after: "）4 张。" },
              lineB: "我看见了，谢谢你。",
              answer: "C"
            },
            {
              id: 57,
              speakerBlank: "A",
              lineA: { before: "（", after: "）以后不能再吃东西了。" },
              lineB: "妈，您说第 1001 次了。",
              answer: "A"
            },
            {
              id: 58,
              speakerBlank: "B",
              lineA: "小姐，葡萄多少钱一斤？",
              lineB: { before: "3 块。今天的葡萄很（", after: "），也很甜。" },
              answer: "F"
            },
            {
              id: 59,
              speakerBlank: "A",
              lineA: { before: "喂，上次（", after: "）的那本书，晚几天还你可以吗？" },
              lineB: "没问题，我现在在外地，回去再说。",
              answer: "E"
            },
            {
              id: 60,
              speakerBlank: "A",
              lineA: { before: "天终于晴了，好久没看见（", after: "）了。" },
              lineB: "天气这么好，我们去河边走走？",
              answer: "B"
            }
          ]
        }
      ]
    },

    part3: {
      title: "第三部分",
      subtitle: "第 61–70 题 · 阅读短文，选择正确答案",
      example: {
        passage: "您是来参加今天会议的吗？您来早了一点儿，现在才 8 点半。您先进来坐吧。",
        question: "会议最可能几点开始？",
        options: { A: "8 点", B: "8 点半", C: "9 点" },
        answer: "C"
      },
      questions: [
        {
          id: 61,
          passage: "站得高，才能看得远。所以，人们对自己的要求高一些，了解的事情就会更多一些。",
          question: "想要了解更多，我们需要：",
          options: { A: "换新的环境", B: "多帮助别人", C: "提高对自己的要求" },
          answer: "C"
        },
        {
          id: 62,
          passage: "熊猫的耳朵、眼睛、鼻子是黑色的，脚也是黑色的，它身上除了白色就是黑色。所以人们说：熊猫的照片只能是黑白的。",
          question: "根据这段话，熊猫：",
          options: { A: "爱照相", B: "很聪明", C: "有个黑鼻子" },
          answer: "C"
        },
        {
          id: 63,
          passage: "老师问小明：“北京和月亮，哪个离你更近？”“当然是月亮了。”小明说。老师问他为什么，他说：“因为我经常可以看到月亮，但要看到北京，我需要花很长时间。”",
          question: "小明为什么认为月亮离他近？",
          options: { A: "月亮很大", B: "容易看到月亮", C: "他没去过北京" },
          answer: "B"
        },
        {
          id: 64,
          passage: "他刚才给我打电话，说那本书里还有一个问题，一会儿你去他那儿看看。以后要注意，一定要认真。",
          question: "那本书：",
          options: { A: "作用不大", B: "有不少错字", C: "被发现还有问题" },
          answer: "C"
        },
        {
          id: 65,
          passage: "小黄，明天上午我有个会，你帮我去机场接李先生吧。他明天 8 点的飞机，你早点儿去，早半个小时到，好不好？谢谢你了。",
          question: "小黄明天最可能：",
          options: { A: "去旅游", B: "去机场接人", C: "要照顾病人" },
          answer: "B"
        },
        {
          id: 66,
          passage: "因为工作需要，我要用到汉语。为了使自己的汉语说得更好，我参加了一个汉语学习班。除了星期天，每天晚上都有课。",
          question: "我星期几没有课？",
          options: { A: "星期日", B: "星期六", C: "星期五" },
          answer: "A"
        },
        {
          id: 67,
          passage: "爸爸希望爷爷和奶奶搬到城里跟我们一起住，但是他们不同意。爷爷说，他们不习惯住楼房，而且不愿意离开那些老邻居。",
          question: "爷爷奶奶不同意什么？",
          options: { A: "卖房子", B: "搬到城里", C: "检查身体" },
          answer: "B"
        },
        {
          id: 68,
          passage: "我妻子是出租车司机，她开车十几年了，北京每一条街道的名字她几乎都知道。她很热情，工作很努力。",
          question: "我妻子是个什么样的人？",
          options: { A: "比较矮", B: "喜欢安静", C: "很了解北京" },
          answer: "C"
        },
        {
          id: 69,
          passage: "中国人常说：“好马不吃回头草。”意思是说，已经过去的就不要再想了，要向前看，别走回头路。",
          question: "这句话主要想告诉我们：",
          options: { A: "要多吃米饭", B: "兴趣很重要", C: "遇事要向前看" },
          answer: "C"
        },
        {
          id: 70,
          passage: "哥哥长得很高，只有一个爱好，就是打篮球。他希望有机会做篮球运动员，但是他现在的水平还不是很高。",
          question: "根据这段话，哥哥：",
          options: { A: "爱打篮球", B: "正在复习", C: "以前是运动员" },
          answer: "A"
        }
      ]
    }
  },

  writing: {
    part1: {
      title: "第一部分",
      subtitle: "第 71–75 题 · 完成句子（点击词语卡片排列，或直接在输入框中修改）",
      example: {
        words: ["小船", "上", "一", "河", "条", "有"],
        answer: "河上有一条小船。"
      },
      questions: [
        {
          id: 71,
          words: ["咖啡里", "放糖", "不要"],
          answers: ["咖啡里不要放糖。"],
          displayAnswer: "咖啡里不要放糖。"
        },
        {
          id: 72,
          words: ["干净了", "把", "碗和筷子", "洗", "吗"],
          answers: ["把碗和筷子洗干净了吗？"],
          displayAnswer: "把碗和筷子洗干净了吗？"
        },
        {
          id: 73,
          words: ["孩子", "了", "突然", "发烧"],
          answers: ["孩子突然发烧了。"],
          displayAnswer: "孩子突然发烧了。"
        },
        {
          id: 74,
          words: ["这个句子", "游戏结束", "表示", "看到"],
          answers: ["看到这个句子表示游戏结束。"],
          displayAnswer: "看到这个句子表示游戏结束。"
        },
        {
          id: 75,
          words: ["她", "很", "这条绿裤子", "对", "满意"],
          answers: ["她对这条绿裤子很满意。", "对这条绿裤子，她很满意。"],
          displayAnswer: "她对这条绿裤子很满意。 / 对这条绿裤子，她很满意。"
        }
      ]
    },

    part2: {
      title: "第二部分",
      subtitle: "第 76–80 题 · 看拼音写汉字（请开启中文输入法填写对应简体汉字）",
      example: {
        before: "没（",
        pinyin: "guān",
        char: "关",
        after: "）系，别难过，高兴点儿。"
      },
      questions: [
        {
          id: 76,
          before: "相信我，面包会有的，牛奶（",
          pinyin: "yě",
          after: "）会有的。",
          answers: ["也"],
          displayAnswer: "也"
        },
        {
          id: 77,
          before: "每个国家都有自己的节（",
          pinyin: "rì",
          after: "）、自己的文化。",
          answers: ["日"],
          displayAnswer: "日"
        },
        {
          id: 78,
          before: "请用铅笔把姓名写（",
          pinyin: "zài",
          after: "）照片后面。",
          answers: ["在"],
          displayAnswer: "在"
        },
        {
          id: 79,
          before: "要学好画画儿，第一，要老师教得好；第二，必须（",
          pinyin: "duō",
          after: "）练习。",
          answers: ["多"],
          displayAnswer: "多"
        },
        {
          id: 80,
          before: "我想请您（",
          pinyin: "wèi",
          after: "）我写介绍信。",
          answers: ["为"],
          displayAnswer: "为"
        }
      ]
    }
  }
};
