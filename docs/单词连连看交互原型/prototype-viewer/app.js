(function () {
  "use strict";

  const isExport = document.body.classList.contains("export-body");
  const exportScreen = isExport ? document.getElementById("screenHost")?.dataset.exportScreen : null;
  const scriptBaseUrl = new URL(".", document.currentScript?.src || location.href);
  const backgroundMusicUrl = new URL("assets/audio/第一关半音量.mp3", scriptBaseUrl).href;
  const CHALLENGE_TIME = 480;
  const MAX_HINTS = 20;
  const CHALLENGE_COST = 50;
  const INITIAL_LIGHTNING = 1024;
  const SEVEN_BY_SEVEN_LETTER_LIMIT = 42;
  const BOARD_GENERATION_ATTEMPTS = 5000;
  const encouragementCopies = ["答对啦！", "太棒啦！", "好眼力！", "稳稳拿下！", "被你找到啦！"];

  const pages = [
    { id: "L00", name: "启动加载", screenId: "l00-startup-loading", type: "启动页面", exportFile: "00-startup-loading.html", source: "用户确认" },
    { id: "P00", name: "游戏首页", screenId: "p00-game-home", type: "主页面", exportFile: "00-game-home.html", source: "用户确认" },
    { id: "P02", name: "限时挑战", screenId: "p02-gameplay", type: "主页面", exportFile: "02-gameplay.html", source: "用户确认" },
    { id: "P03", name: "挑战失败", screenId: "p03-gameplay-timeout", type: "结果页面", exportFile: "03-gameplay-timeout.html", source: "用户确认" },
    { id: "P04", name: "挑战成功", screenId: "p04-level-result", type: "结果页面", exportFile: "04-level-result.html", source: "用户确认" }
  ];

  const activeStateIds = new Set([
    "L00-S01","L00-S02","L00-S03","L00-S04","L00-S05",
    "P00-S01","P00-S02","P00-S03",
    "P02-S01","P02-S02","P02-S03","P02-S04","P02-S05","P02-S06","P02-S07","P02-S08","P02-S09","P02-S10","P02-S11","P02-S12","P02-S13","P02-S14","P02-S15","P02-S16","P02-S17","P02-S22","P02-S23","P02-S24","P02-S25","P02-S26","P02-S27","P02-S28","P02-S29",
    "P03-S01","P03-S02","P04-S01","P04-S02",
    "L01-S01","L01-S02","L01-S03","L01-S04","L03-S01","L03-S02","L03-S03"
  ]);

  const states = [
    ["L00-S01", "L00", "正在加载", "预加载核心配置、棋盘数据和背景音乐，显示进度条。"],
    ["L00-S02", "L00", "加载成功", "进度到达 100%，短暂淡出后进入 P00 首页。"],
    ["L00-S03", "L00", "网络未连接", "加载暂停并提示检查网络设置。"],
    ["L00-S04", "L00", "网络连接异常", "已连接网络但请求失败，提供刷新入口。"],
    ["L00-S05", "L00", "正在刷新", "锁定刷新操作并重新检查加载资源。"],
    ["P00-S01", "P00", "首页等待操作", "展示游戏主标题、背景场景和开始按钮。"],
    ["P00-S02", "P00", "开始按钮聚焦", "开始按钮以呼吸动效和明确焦点吸引用户点击。"],
    ["P00-S03", "P00", "闪电值不足", "开始挑战所需闪电值不足时留在首页并提示。"],
    ["P01-S01", "P01", "首次进入", "没有历史存档，仅第一关可进入。"],
    ["P01-S02", "P01", "继续冒险", "存在未完成关卡，在顶部提供继续入口。"],
    ["P01-S03", "P01", "关卡已解锁", "已解锁关卡具备完整点击、焦点与按压反馈。"],
    ["P01-S04", "P01", "关卡未解锁", "锁定关卡不可进入，同时显示解锁条件。"],
    ["P01-S05", "P01", "历史星级", "已完成关卡展示历史最佳星级。"],
    ["P01-S06", "P01", "存档损坏恢复", "恢复默认进度并提示，不阻断选关。"],
    ["P02-S01", "P02", "等待操作", "目标词、棋盘、总进度和总倒计时均处于默认可操作状态。"],
    ["P02-S02", "P02", "正在拖动", "路径实时跟随指针，格子逐格压缩并提亮。"],
    ["P02-S03", "P02", "回拖撤销", "回到上一格时撤销路径最后一步。"],
    ["P02-S04", "P02", "有效路径预览", "仅展示正交相邻且无自交的当前路径。"],
    ["P02-S05", "P02", "单词正确／连击 1", "显示 COMBO ×1；正确路径发光，单词粒子飞向左侧目标框，目标框强化为已完成，本次棋盘字母消失并保留空位，反馈约 1.1 秒结束。"],
    ["P02-S06", "P02", "首次错误", "本次路径变红并抖动 0.3 秒，随后清空并重置连击。"],
    ["P02-S07", "P02", "连续错误 2 次", "红色抖动后自动高亮正确单词首字母。"],
    ["P02-S08", "P02", "连续错误 3 次及以上", "红色抖动后在首字母之外显示起步方向。"],
    ["P02-S09", "P02", "提示路线", "消耗 1 次提示，字母按单词顺序逐格点亮，连线同步沿完整路线逐段绘制后淡出。"],
    ["P02-S10", "P02", "提示次数用完", "提示按钮保留并显示 0，点击时给出轻量反馈。"],
    ["P02-S11", "P02", "时间提醒", "剩余 60 秒时数字时钟进入橙色提醒。"],
    ["P02-S12", "P02", "时间危急", "剩余 30 秒时数字时钟变红，并在每次跳秒时抖动。"],
    ["P02-S13", "P02", "连击 2", "漂浮显示 COMBO ×2，并叠加更强粒子反馈。"],
    ["P02-S14", "P02", "连击 3–4", "显示实际连击数 COMBO ×3 或 COMBO ×4，并叠加全屏闪光。"],
    ["P02-S15", "P02", "Jelly Fever", "连击达到 5 次及以上进入 Jelly Fever 彩虹扫光和强化音效；画面仍只显示 COMBO ×实际连击数，不显示 FEVER 字样。"],
    ["P02-S16", "P02", "重复提交", "提示单词已找到，不重复奖励。"],
    ["P02-S17", "P02", "指针取消", "越界、取消或丢失捕获时取消路径且不计错误。"],
    ["P02-S18", "P02", "主动暂停", "暂停计时、拖动和延迟语音，打开 L02。"],
    ["P02-S19", "P02", "页面隐藏自动暂停", "页面隐藏时自动暂停并取消当前输入。"],
    ["P02-S20", "P02", "果冻归零", "若补给可用则进入 L04，否则进入 P05。"],
    ["P02-S21", "P02", "声音关闭", "音效与朗读一起关闭。"],
    ["P02-S22", "P02", "TTS 不可用", "保留文字和动效，不阻断游戏。"],
    ["P02-S23", "P02", "减少动态效果", "取消持续漂浮、扫描和强缩放。"],
    ["P02-S24", "P02", "难度递增", "完成当前词组后无结算地进入下一难度阶段，总时间继续。"],
    ["P02-S25", "P02", "布局 1｜3×3 直线入门", "第 1 关：3×3 棋盘，仅展示横向直线路径，帮助理解基础连线。"],
    ["P02-S26", "P02", "布局 2｜4×4 首次转折", "第 3 关：4×4 棋盘，出现一次转折，单词数量增加。"],
    ["P02-S27", "P02", "布局 3｜5×5 多转折", "第 5 关：5×5 棋盘，四个单词以多转折路径分布。"],
    ["P02-S28", "P02", "布局 4｜6×6 密集路径", "第 7 关：6×6 棋盘，目标词更长、路径更密集。"],
    ["P02-S29", "P02", "布局 5｜7×7 高难布局", "第 10 关：7×7 棋盘，多词、多转折与更高搜索负荷。"],
    ["P03-S01", "P03", "挑战超时", "规定时间内未完成全部单词，清空进度并提供从头挑战。"],
    ["P03-S02", "P03", "闪电值不足", "重新挑战所需 50 点闪电值不足，保持失败页。"],
    ["P03-S03", "P03", "果冻仍可挑战", "果冻大于 0，可重新挑战当前关卡。"],
    ["P03-S04", "P03", "果冻归零可补给", "补给机会可用，进入 L04。"],
    ["P03-S05", "P03", "果冻归零不可补给", "补给已使用，进入 P05。"],
    ["P04-S01", "P04", "挑战成功", "规定时间内完成全部单词，展示完成结果。"],
    ["P04-S02", "P04", "闪电值不足", "再来一次所需 50 点闪电值不足，保持成功页。"],
    ["P04-S03", "P04", "二星结果", "错误不超过 2 次。"],
    ["P04-S04", "P04", "三星结果", "零失误且剩余时间不低于 30%。"],
    ["P04-S05", "P04", "下一关解锁", "完成当前关卡后首次解锁下一关。"],
    ["P04-S06", "P04", "第十关完成", "完成全部关卡后进入完整冒险结算。"],
    ["P05-S01", "P05", "主动结束", "保存解锁和星级后结束当前冒险。"],
    ["P05-S02", "P05", "补给失败", "补给题答错后结束冒险。"],
    ["P05-S03", "P05", "补给已用尽", "再次归零且补给已使用。"],
    ["P05-S04", "P05", "十关完成", "展示完整冒险完成结果。"],
    ["L01-S01", "P02", "小手定位首字母", "首次挑战直接显示棋盘，小手定位第一个正确单词的首字母。"],
    ["L01-S02", "P02", "小手沿路径移动", "小手按单词顺序沿正确格子移动，路径同步逐段绘制。"],
    ["L01-S03", "P02", "完成轨迹演示", "小手到达末字母，完整轨迹短暂停留但不判定答对。"],
    ["L01-S04", "P02", "引导结束", "小手与演示路径淡出；玩家开始操作时可立即提前结束。"],
    ["L02-S01", "P02", "主动暂停打开", "用户点击暂停或按 Escape。", "L02"],
    ["L02-S02", "P02", "自动暂停打开", "页面隐藏或应用失焦。", "L02"],
    ["L02-S03", "P02", "恢复游戏", "关闭弹窗并恢复计时。", "L02"],
    ["L02-S04", "P02", "请求结束挑战", "进入 L03 二次确认。", "L02"],
    ["L03-S01", "P02", "返回挽留弹框", "询问是否退出单词连连看，并提示再次进入需要消耗闪电值。", "L03"],
    ["L03-S02", "P02", "继续挑战", "关闭挽留弹框并恢复计时，不改变游戏数据。", "L03"],
    ["L03-S03", "P02", "退出挑战", "清空本次进度并返回首页。", "L03"],
    ["L04-S01", "P02", "补给题待选择", "显示英文词与三个中文释义。", "L04"],
    ["L04-S02", "P02", "答案判定中", "选择后锁定三个答案，避免重复提交。", "L04"],
    ["L04-S03", "P02", "补给成功", "增加 30 颗果冻并继续当前关卡。", "L04"],
    ["L04-S04", "P02", "补给失败", "显示正确答案后进入 P05。", "L04"]
  ].map(([id, pageId, name, description, layer]) => ({ id, pageId, name, description, layer: layer || null }))
    .filter(state => activeStateIds.has(state.id));

  const globalModes = [
    { id: "G01", name: "正常本地运行", description: "全部核心资源可用。" },
    { id: "G02", name: "断网运行", description: "核心游戏不依赖网络。" },
    { id: "G03", name: "装饰资源降级", description: "装饰失败时使用 CSS 图形。" },
    { id: "G04", name: "键盘导航", description: "可通过键盘完成核心流程。" },
    { id: "G05", name: "减少动态效果", description: "关闭非必要运动反馈。" }
  ];

  const componentStates = ["默认", "Hover", "Focus-visible", "Pressed / Active", "Selected", "Disabled", "Loading", "Success", "Error"]
    .map((name, index) => ({ id: `C${String(index + 1).padStart(2, "0")}`, name }));

  const levelTemplates = [
    { id: 1, name: "果冻苗圃", size: 3, time: 35, turns: [0,0,0], orientation: "horizontal", theme: "果冻花园", words: [["cat","猫"],["dog","狗"],["sun","太阳"]] },
    { id: 2, name: "糖果溪谷", size: 3, time: 40, turns: [0,0,0], orientation: "vertical", theme: "糖果溪谷", words: [["one","一"],["two","二"],["six","六"]] },
    { id: 3, name: "贝壳浅滩", size: 4, time: 45, turns: [1,1,1,1], theme: "海湾寻宝", words: [["sea","海"],["bay","海湾"],["map","地图"],["gem","宝石"]] },
    { id: 4, name: "萤火森林", size: 4, time: 50, turns: [1,1,1,1], theme: "森林夜行", words: [["owl","猫头鹰"],["fox","狐狸"],["elk","麋鹿"],["moth","飞蛾"]] },
    { id: 5, name: "水果工坊", size: 5, time: 60, turns: [2,2,2,2], theme: "水果果冻", words: [["pear","梨"],["plum","李子"],["lime","青柠"],["kiwi","猕猴桃"]] },
    { id: 6, name: "薄荷农场", size: 5, time: 70, turns: [2,2,2,2,2], theme: "田园工坊", words: [["wheat","小麦"],["field","田地"],["plant","植物"],["horse","马"],["sheep","绵羊"]] },
    { id: 7, name: "星球码头", size: 6, time: 80, turns: [3,3,3,3,3], theme: "太空码头", words: [["comet","彗星"],["robot","机器人"],["venus","金星"],["earth","地球"],["alien","外星人"]] },
    { id: 8, name: "彩虹峡谷", size: 6, time: 90, turns: [3,3,3,3,3,3], theme: "彩虹峡谷", words: [["cloud","云"],["light","光"],["color","颜色"],["prism","棱镜"],["magic","魔法"],["shine","闪耀"]] },
    { id: 9, name: "暴风观测站", size: 7, time: 105, turns: [2,3,3,2,3,4], theme: "天气观测站", words: [["storm","暴风雨"],["cloud","云"],["radar","雷达"],["windy","有风的"],["breeze","微风"],["thunder","雷声"]] },
    { id: 10, name: "王牌秘境", size: 7, time: 120, turns: [1,2,3,3,3,4], theme: "扑克牌秘境", words: [["heart","红心"],["spade","黑桃"],["clubs","梅花"],["queen","王后"],["joker","小丑"],["diamond","方片"]] }
  ];
  const levels = levelTemplates.map(cloneLevel);
  levels.forEach(enforceLevelCapacity);

  const fixedPaths = {
    1: [[0,1,2],[6,7,8],[3,4,5]],
    2: [[0,3,6],[2,5,8],[1,4,7]],
    3: [[1,0,4],[2,3,7],[8,12,13],[11,15,14]],
    4: [[1,0,4],[2,3,7],[8,12,13],[6,10,14,15]],
    5: [[0,5,6,7],[2,3,8,9],[10,15,16,21],[14,19,18,23]],
    6: [[1,0,5,10,11],[2,3,4,9,8],[13,14,19,24,23],[16,15,20,21,22],[6,7,12,17,18]],
    7: [[0,6,7,1,2],[3,4,10,11,17],[18,24,25,31,32],[23,29,28,34,35],[12,13,19,20,26]],
    8: [[0,6,7,1,2],[3,4,10,11,17],[18,24,25,31,32],[23,29,28,34,35],[12,13,19,20,26],[8,14,15,21,22]],
    9: [[21,28,35,36,43],[0,7,8,1,2],[4,5,12,13,20],[27,34,41,40,47],[31,38,39,46,45,44],[3,10,17,18,25,26,33]],
    10: [[1,0,7,14,21],[2,3,10,17,18],[4,5,12,13,20],[28,35,36,43,44],[34,41,40,47,48],[27,26,33,32,39,46,45]]
  };

  const rules = [
    { id: "L00-E01", pageId: "L00", states: ["L00-S01","L00-S02"], short: "01", kind: "state", x: 50, y: 82, target: ".startup-progress", title: "启动加载与成功", source: "用户确认", trigger: "打开游戏", precondition: "进入启动流程", feedback: "进度条加载核心数据和本地音频，最短展示 1.2 秒", result: "加载成功后淡出并进入 P00", exception: "失败时停留在加载画面并打开网络弹框", binding: "startup timer", qa: "成功态达到 100%，不会闪屏", teaching: "加载文案简短口语化" },
    { id: "L00-E02", pageId: "L00", states: ["L00-S03","L00-S04","L00-S05"], short: "02", kind: "event", x: 50, y: 55, target: "#networkModal", title: "网络失败恢复", source: "用户确认", trigger: "设置网络、刷新或取消", precondition: "网络未连接或连接异常", feedback: "弹框按钮提供按压反馈；刷新进入加载态", result: "刷新成功进入 P00；取消返回上一层", exception: "HTML 原型仅模拟系统网络设置", binding: "data-action=network-settings / retry-loading / cancel-loading", qa: "两种网络原因文案和主操作不同", teaching: "不涉及学习内容" },
    { id: "P00-E01", pageId: "P00", states: ["P00-S01","P00-S02","P00-S03"], short: "01", kind: "event", x: 50, y: 64, target: "[data-action='start-game']", title: "开始挑战", source: "用户确认", trigger: "点击“开始挑战”", precondition: "闪电值不少于 50", feedback: "按钮整体呼吸、强化按压音效并扣除 50 点闪电值", result: "直接进入 P02，显示“已消耗 50 个闪电值”", exception: "闪电值不足时留在首页并提示", binding: "data-action=start-game", qa: "按钮无英文；不经过选关；总计时 08:00", teaching: "首次进入先展示操作教学" },
    { id: "P00-E02", pageId: "P00", states: ["P00-S01","P00-S02","P00-S03"], short: "A", kind: "event", x: 92, y: 4, target: "#globalSoundBtn", title: "外层全局声音开关", source: "用户确认", trigger: "点击预览标题栏“声音开/关”", precondition: "评审原型已打开", feedback: "按钮文案与按压状态立即切换", result: "统一开启或关闭背景音乐、操作音效和朗读，切换页面时保持", exception: "不在正式游戏画面内显示", binding: "id=globalSoundBtn", qa: "P00 与 P02 切换后声音状态不重置", teaching: "无" },
    { id: "P02-E01", pageId: "P02", states: ["P02-S01","P02-S02","P02-S03","P02-S04","P02-S05","P02-S06","P02-S16","P02-S17"], short: "01", kind: "area", x: 60, y: 55, target: ".letter-board", title: "连接字母路径", source: "用户确认", trigger: "拖动、点选或键盘选择格子", precondition: "倒计时大于 0 且没有退出弹框", feedback: "六种浅淡低饱和彩色底板上的深色字母逐格提亮，格子中心之间实时绘制圆角路径线", result: "松手后校验字母串与完整坐标路径", exception: "取消时路径消失；非法路径进入 0.3 秒红色抖动反馈", binding: "pointer / keyboard handlers + selectionPath", qa: "棋盘字母与目标单词大小写完全一致；仅正序完整路径可完成；路径线不遮挡字母", teaching: "拼写顺序和大小写共同决定操作结果" },
    { id: "P02-E02", pageId: "P02", states: ["P02-S01","P02-S09","P02-S10"], short: "02", kind: "event", x: 14, y: 83, target: "[data-action='hint']", title: "使用提示", source: "用户确认", trigger: "点击面板底部提示按钮", precondition: "本局提示次数初始为 20", feedback: "次数减 1；目标词路径从首字母开始逐格点亮，连线同步逐段延伸，完整路径短暂停留后淡出", result: "动画期间棋盘可继续操作；玩家开始连线时提示动画立即结束", exception: "归零后保留按钮和数字 0；减少动态效果时短暂显示完整路线", binding: "data-action=hint + hintPath", qa: "路径顺序与词库完全一致；连线不遮挡字母；动画结束无残留；0 时不消失", teaching: "首次教学说明小数字代表剩余次数" },
    { id: "P02-E04", pageId: "P02", states: ["P02-S01","L03-S01"], short: "04", kind: "event", x: 5, y: 7, target: "[data-action='back-challenge']", title: "返回并挽留", source: "用户确认", trigger: "点击左上角返回按钮", precondition: "挑战进行中", feedback: "暂停倒计时并打开退出挽留弹框", result: "继续挑战或退出返回首页", exception: "退出清空本次进度", binding: "data-action=back-challenge", qa: "不再显示旧的结束确认弹框", teaching: "再次进入需要消耗闪电值" },
    { id: "P02-E05", pageId: "P02", states: ["P02-S01","P02-S24"], short: "T", kind: "event", x: 96, y: 4, target: "#skipDifficultyBtn", title: "测试跳过当前难度", source: "用户确认", trigger: "点击外层“跳过当前难度”", precondition: "P02 正在挑战且没有弹层", feedback: "一次性补齐当前难度剩余单词数量", result: "保留总倒计时并进入下一难度；难度 10 进入 P04", exception: "仅评审测试工具，不进入独立导出和正式游戏画面", binding: "id=skipDifficultyBtn", qa: "累计完成数正确且不重置时间", teaching: "无" },
    { id: "P02-E06", pageId: "P02", states: ["*"], short: "A", kind: "event", x: 92, y: 4, target: "#globalSoundBtn", title: "外层全局声音开关", source: "用户确认", trigger: "点击预览标题栏“声音开/关”", precondition: "评审原型已打开", feedback: "按钮文案与按压状态立即切换", result: "统一开启或关闭背景音乐、操作音效和朗读，切换页面时保持", exception: "不在正式游戏画面内显示", binding: "id=globalSoundBtn", qa: "声音状态跨页面保持", teaching: "无" },
    { id: "P02-E07", pageId: "P02", states: ["P02-S01","P02-S24"], short: "07", kind: "area", x: 50, y: 7, target: ".challenge-progress-wrap", title: "难度与总单词进度", source: "用户确认", trigger: "完成单词或进入下一难度", precondition: "挑战进行中", feedback: "十段式进度条在页面顶部居中，难度数字放大；完成数量紧贴进度条右侧且不使用底框", result: "分母使用本局实际进入棋盘的单词总数，不统计因容量或生成失败被舍弃的单词", exception: "本局实际词数发生调整时同步更新分母", binding: "challenge-progress / challenge-count", qa: "进度条中心与画面中心一致；数量不叠在进度条内；完成数不得超过动态分母", teaching: "无" },
    { id: "P02-E08", pageId: "P02", states: ["P02-S29"], short: "08", kind: "area", x: 14, y: 42, target: ".target-panel", title: "7×7 单词容量与降级", source: "用户确认", trigger: "生成第 9～10 难度棋盘", precondition: "7×7 候选词组已完成取词", feedback: "生成前统计目标词总字母数；超过 42 时舍弃当前最长单词并重新统计", result: "总字母数不超过 42 后再生成路径；左侧仅显示本局实际采用的单词，最多 6 个", exception: "总字母数合规但路径多次生成失败时，重新布局后仍失败则继续舍弃一个最长单词；仅剩 1 个词仍不满足指定拐点时改用连续备用路径；无有效词时进入 P03-S01；不得截断单词、复用格子或展示空路径棋盘", binding: "enforceLevelCapacity + generateBoard", qa: "7×7 有效字母数 ≤ 42；被舍弃词不进入左侧列表、答案和总进度分母；不出现数据错误页", teaching: "无" },
    { id: "P02-S06-E01", pageId: "P02", states: ["P02-S06","P02-S07","P02-S08","P02-S16"], short: "06", kind: "state", x: 61, y: 55, target: ".letter-board", title: "错误路径反馈", source: "用户确认", trigger: "提交错误或重复路径", precondition: "存在本次选中路径", feedback: "选中字母变红并抖动 0.3 秒，播放短促错误音效", result: "清除路径并恢复操作；连击清零", exception: "不显示文字说明条；连续错误仍可提供渐进帮助", binding: "game.lastWrongPath", qa: "只抖动本次路径，不抖动整盘", teaching: "颜色和运动共同表达错误" },
    { id: "P02-S11-E01", pageId: "P02", states: ["P02-S11","P02-S12"], short: "11", kind: "state", x: 89, y: 7, target: ".timer-value", title: "数字时钟与危急反馈", source: "用户确认", trigger: "剩余 60 秒或 30 秒", precondition: "全部单词尚未完成", feedback: "顶部右侧 MM:SS 数字时钟先橙色，30 秒内变红并每秒抖动", result: "倒计时继续，棋盘保持可操作；进度条仍精确居中", exception: "减少动态效果时保留颜色不抖动", binding: "timer threshold", qa: "时钟位于右侧且格式始终为两位分钟和秒", teaching: "时钟清楚可读" },
    { id: "P02-S15-E01", pageId: "P02", states: ["P02-S05","P02-S13","P02-S14","P02-S15"], short: "15", kind: "state", x: 58, y: 30, target: "#celebrationLayer", title: "连击强化反馈", source: "用户确认", trigger: "每次连续答对；5 次及以上进入 Jelly Fever", precondition: "中间没有错误提交", feedback: "统一显示 COMBO ×实际连击数，并使用全屏扫光、粒子爆发与分级音效；5 次及以上强化视觉与音效但不出现 FEVER 文案", result: "约 1.1 秒内完全消失并恢复操作；连击不常驻", exception: "答错清零；减少动态效果时降级", binding: "state=P02-S05 / P02-S13 / P02-S14 / P02-S15 + game.combo", qa: "×1 即出现；×5 进入 Jelly Fever；×6 继续显示真实数值；无 FEVER 字样", teaching: "不改变拼写规则" },
    { id: "P02-S05-E01", pageId: "P02", states: ["P02-S05","P02-S13","P02-S14","P02-S15"], short: "05", kind: "state", x: 52, y: 54, target: ".board-shell", title: "答对后棋盘单词消失", source: "用户确认", trigger: "完整路径判定正确", precondition: "目标词尚未完成", feedback: "路径闪耀、提示卡、闪光、射线和彩屑同步加速；单词光球飞向左侧对应目标，目标框放大并标记已找到，棋盘中的本次字母随即消失", result: "所有反馈约 1.1 秒内收束；棋盘原位置保留为空位且其他格子不重排；左侧单词列表始终保留；进度条增长", exception: "不显示棋盘顶部正确提示条", binding: "runCorrectTransfer", qa: "动画无拖尾或阶段脱节；消失对象仅为棋盘字母，左侧对应单词仍可见并显示已找到", teaching: "随机显示五种口语化鼓励文案" },
    { id: "L01-E01", pageId: "P02", states: ["L01-S01","L01-S02","L01-S03","L01-S04"], short: "G1", kind: "state", x: 62, y: 54, target: ".board-shell", title: "首次棋盘轨迹引导", source: "用户确认", trigger: "本次打开原型后首次开始挑战", precondition: "尚未完成本次会话引导", feedback: "不打开弹框；小手从第一个正确单词的首字母出发，按顺序沿完整路径移动，格子和连线同步点亮", result: "演示结束或玩家开始操作时进入 P02-S01；不自动判定答对、不增加进度", exception: "重新挑战不重复；减少动态效果时直接显示完整路径后淡出", binding: "#tutorialHand + animateFirstWordGuide", qa: "棋盘始终可见；引导轨迹与第一目标词坐标完全一致；用户操作可立即打断", teaching: "直接在真实棋盘上演示正确连接顺序" },
    { id: "L03-E01", pageId: "P02", states: ["L03-S01","L03-S02","L03-S03"], short: "C1", kind: "event", x: 50, y: 60, target: "#exitConfirmModal", title: "退出挽留弹框", source: "用户确认", trigger: "点击继续挑战或退出", precondition: "挽留弹框已打开", feedback: "标题询问是否退出，说明再次进入会消耗闪电值", result: "继续关闭弹框；退出清空进度并回到 P00", exception: "默认焦点落在继续挑战", binding: "data-layer=L03", qa: "文案与按钮顺序符合参考", teaching: "无惩罚性长说明" },
    { id: "P03-E01", pageId: "P03", states: ["P03-S01","P03-S02"], short: "01", kind: "event", x: 58, y: 75, target: "[data-action='retry-challenge']", title: "失败后重新挑战", source: "用户确认", trigger: "点击“重新挑战 ⚡50”", precondition: "闪电值不少于 50", feedback: "扣除 50 并显示消耗 Toast", result: "从第一组、08:00、20 次提示重新开始", exception: "不足时留在 P03", binding: "data-action=retry-challenge", qa: "失败页右上角显示当前闪电总量", teaching: "不保留中间进度" },
    { id: "P03-E02", pageId: "P03", states: ["P03-S01"], short: "02", kind: "event", x: 42, y: 75, target: "[data-action='back-home']", title: "失败后返回首页", source: "用户确认", trigger: "点击“返回首页”", precondition: "挑战失败", feedback: "按钮按压", result: "不消耗闪电值并回到 P00", exception: "本次进度保持清空", binding: "data-action=back-home", qa: "闪电余额不变化", teaching: "无" },
    { id: "P04-E01", pageId: "P04", states: ["P04-S01","P04-S02"], short: "01", kind: "event", x: 58, y: 78, target: "[data-action='restart-challenge']", title: "成功后再来一次", source: "用户确认", trigger: "点击“再来一次 ⚡50”", precondition: "闪电值不少于 50", feedback: "扣除 50 并显示消耗 Toast", result: "从第一组、08:00、20 次提示重新开始", exception: "不足时留在 P04", binding: "data-action=restart-challenge", qa: "保留完成单词、剩余时间、最高连击三项结果", teaching: "不保存历史进度" },
    { id: "P04-E02", pageId: "P04", states: ["P04-S01"], short: "02", kind: "event", x: 42, y: 78, target: "[data-action='back-home']", title: "成功后返回首页", source: "用户确认", trigger: "点击“返回首页”", precondition: "挑战成功", feedback: "按钮按压", result: "不消耗闪电值并回到 P00", exception: "无", binding: "data-action=back-home", qa: "闪电余额不变化", teaching: "无" }
  ];

  const stateById = Object.fromEntries(states.map(state => [state.id, state]));
  const pageById = Object.fromEntries(pages.map(page => [page.id, page]));
  const levelBoards = new Map();

  let currentPage = "L00";
  let currentState = "L00-S01";
  let currentLevel = 1;
  let currentRuleId = null;
  let roleFilter = "all";
  let reviewMode = true;
  let markersVisible = true;
  let previewZoom = 1;
  let activeLayer = null;
  let game = null;
  let toastTimer = null;
  let timerHandle = null;
  let transitionTimer = null;
  let startupTimer = null;
  let hintAnimationToken = 0;
  let tutorialSeen = false;
  let lightning = INITIAL_LIGHTNING;
  let encouragementQueue = [];
  let pendingGameToast = "";

  const audioEngine = {
    enabled: true,
    interacted: false,
    context: null,
    master: null,
    sfxGain: null,
    bgmElement: null,
    currentTrack: null,
    duckTimer: null,

    ensure() {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return false;
      if (!this.context) {
        this.context = new AudioContextCtor();
        this.master = this.context.createGain();
        this.sfxGain = this.context.createGain();
        this.master.gain.value = 0.9;
        this.sfxGain.gain.value = 0.72;
        this.sfxGain.connect(this.master);
        this.master.connect(this.context.destination);
      }
      if (!this.bgmElement) {
        this.bgmElement = new Audio(backgroundMusicUrl);
        this.bgmElement.loop = true;
        this.bgmElement.preload = "auto";
        this.bgmElement.volume = 0.6;
      }
      this.interacted = true;
      if (this.context.state === "suspended") this.context.resume().catch(() => {});
      return true;
    },

    tone(frequency, duration, volume, type, destination, delay) {
      if (!this.context || !this.enabled) return;
      const start = this.context.currentTime + (delay || 0);
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = type || "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(destination || this.sfxGain);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.03);
    },

    play(type, step) {
      if (!this.enabled || !this.ensure()) return;
      const offset = Number(step || 0);
      const sounds = {
        click: () => this.tone(520, 0.07, 0.045, "sine"),
        start: () => { this.duck(760, 0.16); this.tone(294, 0.17, 0.2, "sawtooth"); this.tone(440, 0.24, 0.18, "triangle", this.sfxGain, 0.055); this.tone(659, 0.32, 0.16, "triangle", this.sfxGain, 0.12); },
        cell: () => this.tone(390 + Math.min(10, offset) * 28, 0.08, 1, "sine"),
        hint: () => { this.tone(620, 0.12, 0.06, "triangle"); this.tone(780, 0.16, 0.05, "triangle", this.sfxGain, 0.09); },
        correct: () => { this.duck(620, 0.26); [523,659,784,1047].forEach((frequency, index) => this.tone(frequency, 0.34, 0.11, "triangle", this.sfxGain, index * 0.05)); },
        wrong: () => { this.tone(330, 0.16, 0.06, "sine"); this.tone(247, 0.22, 0.05, "sine", this.sfxGain, 0.08); },
        fever: () => { this.duck(920, 0.12); [392,523,659,784,1047,1319].forEach((frequency, index) => this.tone(frequency, 0.48, 0.1, index < 2 ? "sawtooth" : "triangle", this.sfxGain, index * 0.04)); },
        pause: () => this.tone(280, 0.18, 0.05, "triangle"),
        supply: () => [440,554,659].forEach((frequency, index) => this.tone(frequency, 0.24, 0.065, "triangle", this.sfxGain, index * 0.07)),
        unlock: () => [523,659,880].forEach((frequency, index) => this.tone(frequency, 0.34, 0.07, "triangle", this.sfxGain, index * 0.09))
      };
      (sounds[type] || sounds.click)();
    },

    duck(duration, volume) {
      if (!this.bgmElement || this.bgmElement.paused) return;
      clearTimeout(this.duckTimer);
      this.bgmElement.volume = Math.max(0, Math.min(1, volume));
      this.duckTimer = setTimeout(() => {
        if (this.bgmElement && this.enabled) this.bgmElement.volume = 0.6;
      }, duration || 600);
    },

    startTrack(trackId) {
      if (!this.enabled || !this.interacted || !this.ensure()) return;
      if (this.currentTrack === trackId && !this.bgmElement.paused) return;
      this.currentTrack = trackId;
      this.bgmElement.volume = 0.6;
      this.bgmElement.play().catch(() => {});
    },

    stopTrack() {
      this.bgmElement?.pause();
      this.currentTrack = null;
    },

    setEnabled(value) {
      this.enabled = Boolean(value);
      if (!this.enabled) {
        this.stopTrack();
        if ("speechSynthesis" in window) try { speechSynthesis.cancel(); } catch (_) {}
      } else {
        this.ensure();
        syncBackgroundMusic();
      }
    }
  };

  function syncBackgroundMusic() {
    if (!audioEngine.enabled || !audioEngine.interacted) return;
    if (["P00","P02","P03","P04"].includes(currentPage)) audioEngine.startTrack("第一关半音量.mp3");
    else audioEngine.stopTrack();
  }

  function seeded(seed) {
    let value = seed >>> 0;
    return function () {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function shuffled(items, random) {
    return [...items].sort(() => random() - 0.5);
  }

  function cloneLevel(level) {
    return {
      ...level,
      turns: [...level.turns],
      words: level.words.map(entry => [...entry]),
      discardedWords: []
    };
  }

  function effectiveLetterLimit(level) {
    return level.size === 7 ? SEVEN_BY_SEVEN_LETTER_LIMIT : level.size * level.size;
  }

  function levelLetterTotal(level) {
    return level.words.reduce((sum, entry) => sum + [...entry[0]].length, 0);
  }

  function discardLongestWord(level, reason) {
    if (!level.words.length) return null;
    let longestIndex = 0;
    for (let index = 1; index < level.words.length; index += 1) {
      if ([...level.words[index][0]].length > [...level.words[longestIndex][0]].length) longestIndex = index;
    }
    const [removedWord] = level.words.splice(longestIndex, 1);
    const [removedTurns] = level.turns.splice(longestIndex, 1);
    level.discardedWords.push({ word: removedWord, turns: removedTurns, reason });
    return removedWord;
  }

  function enforceLevelCapacity(level) {
    const limit = effectiveLetterLimit(level);
    while (level.words.length && levelLetterTotal(level) > limit) {
      discardLongestWord(level, "letter-limit");
    }
    return level;
  }

  function resetLevelConfigs() {
    levels.splice(0, levels.length, ...levelTemplates.map(cloneLevel));
    levels.forEach(enforceLevelCapacity);
    levelBoards.clear();
  }

  function findPath(size, length, targetTurns, used, random, orientation) {
    const starts = shuffled(Array.from({ length: size * size }, (_, index) => index), random);
    const baseDirections = orientation === "horizontal" ? [[0,1],[0,-1]] : orientation === "vertical" ? [[1,0],[-1,0]] : [[1,0],[-1,0],[0,1],[0,-1]];
    const key = (row, col) => row * size + col;

    function walk(path, lastDir, turns) {
      if (path.length === length) return turns === targetTurns ? path : null;
      const remainingMoves = length - path.length;
      if (turns > targetTurns || turns + remainingMoves < targetTurns) return null;
      const last = path[path.length - 1];
      const row = Math.floor(last / size);
      const col = last % size;
      const directions = shuffled(baseDirections, random);
      for (const dir of directions) {
        const nextRow = row + dir[0];
        const nextCol = col + dir[1];
        if (nextRow < 0 || nextRow >= size || nextCol < 0 || nextCol >= size) continue;
        const next = key(nextRow, nextCol);
        if (used.has(next) || path.includes(next)) continue;
        const nextTurns = lastDir && (lastDir[0] !== dir[0] || lastDir[1] !== dir[1]) ? turns + 1 : turns;
        const result = walk([...path, next], dir, nextTurns);
        if (result) return result;
      }
      return null;
    }

    for (const start of starts) {
      if (used.has(start)) continue;
      const path = walk([start], null, 0);
      if (path) return path;
    }
    return null;
  }

  function continuousFallbackPath(size, length) {
    if (length < 1 || length > size * size) return null;
    const path = [];
    for (let row = 0; row < size; row += 1) {
      const columns = Array.from({ length: size }, (_, column) => row % 2 === 0 ? column : size - 1 - column);
      for (const column of columns) path.push(row * size + column);
    }
    return path.slice(0, length);
  }

  function generateBoard(level) {
    if (levelBoards.has(level.id)) return levelBoards.get(level.id);
    const alphabet = "abcdefghijklmnopqrstuvwxyz";
    enforceLevelCapacity(level);

    while (level.words.length) {
      for (let attempt = 0; attempt < BOARD_GENERATION_ATTEMPTS; attempt += 1) {
        const random = Math.random;
        const used = new Set();
        const wordPaths = [];
        let failed = false;
        for (let index = 0; index < level.words.length; index += 1) {
          const word = level.words[index][0];
          const path = findPath(level.size, word.length, level.turns[index], used, random, level.orientation);
          if (!path) { failed = true; break; }
          path.forEach(cell => used.add(cell));
          wordPaths.push(path);
        }
        if (failed) continue;
        const letters = Array.from({ length: level.size * level.size }, () => alphabet[Math.floor(random() * alphabet.length)]);
        level.words.forEach((entry, wordIndex) => {
          [...entry[0]].forEach((letter, letterIndex) => { letters[wordPaths[wordIndex][letterIndex]] = letter; });
        });
        const result = { letters, wordPaths };
        levelBoards.set(level.id, result);
        return result;
      }
      if (level.words.length <= 1) break;
      discardLongestWord(level, "path-generation");
    }

    if (level.words.length === 1) {
      const random = Math.random;
      const word = level.words[0][0];
      const path = continuousFallbackPath(level.size, [...word].length);
      if (path) {
        const letters = Array.from({ length: level.size * level.size }, () => alphabet[Math.floor(random() * alphabet.length)]);
        [...word].forEach((letter, letterIndex) => { letters[path[letterIndex]] = letter; });
        const result = { letters, wordPaths: [path] };
        levelBoards.set(level.id, result);
        return result;
      }
    }

    return null;
  }

  function pageStateLabel() {
    return stateById[currentState]?.name || currentState;
  }

  function levelConfig() {
    return levels.find(level => level.id === currentLevel) || levels[2];
  }

  function screenStateBadge() {
    return "";
  }

  function annotationLayer() {
    return `<div class="annotation-layer" aria-label="界面规则标记"></div>`;
  }

  function formatTime(seconds) {
    const safe = Math.max(0, Math.ceil(Number(seconds) || 0));
    return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
  }

  function lightningIcon() {
    return `<span class="lightning-icon" aria-hidden="true"></span>`;
  }

  function energyPill() {
    return `<div class="energy-pill" aria-label="当前闪电值 ${lightning}">${lightningIcon()}<strong>${lightning}</strong></div>`;
  }

  function nextEncouragement() {
    if (!encouragementQueue.length) encouragementQueue = shuffled(encouragementCopies, Math.random);
    return encouragementQueue.shift();
  }

  function startupLoadingTemplate() {
    const isSuccess = currentState === "L00-S02";
    const isOffline = currentState === "L00-S03";
    const isNetworkError = currentState === "L00-S04";
    const isRetrying = currentState === "L00-S05";
    const progress = isSuccess ? 100 : isRetrying ? 58 : 32;
    const showNetworkModal = isOffline || isNetworkError;
    return `<section class="screen startup-screen ${isSuccess ? "is-success" : ""}" id="l00-startup-loading" data-page-id="L00" data-doc="doc-l00" data-state-id="${currentState}">
      <div class="startup-clouds" aria-hidden="true"></div>
      <main class="startup-content">
        <h2 class="startup-logo" aria-label="单词连连看"><span>单词</span><span>连连看</span></h2>
        <div class="startup-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><i style="--startup-progress:${progress}%"></i></div>
        <p>${isSuccess ? "准备好啦！" : isRetrying ? "正在重新连接…" : "等等我，马上就好啦…"}</p>
      </main>
      <div class="modal-layer network-layer" id="networkModal" ${showNetworkModal ? "" : "hidden"}><div class="modal-card network-card" role="dialog" aria-modal="true"><h3>${isOffline ? "网络未连接，请检查网络设置" : "网络好像开小差了，请刷新重试"}</h3><div class="modal-actions"><button class="secondary" data-action="cancel-loading">取消</button><button class="network-primary" data-action="${isOffline ? "network-settings" : "retry-loading"}">${isOffline ? "设置网络" : "刷新"}</button></div></div></div>
      ${annotationLayer()}
    </section>`;
  }

  function gameToastTemplate() {
    return pendingGameToast ? `<div class="game-toast" role="status">${lightningIcon()}<span>${pendingGameToast}</span></div>` : "";
  }

  function homeScreenTemplate() {
    return `<section class="screen home-screen" id="p00-game-home" data-page-id="P00" data-doc="doc-p00" data-state-id="${currentState}">
      <div class="home-sky-decoration home-cloud-one" aria-hidden="true"></div>
      <div class="home-sky-decoration home-cloud-two" aria-hidden="true"></div>
      <div class="home-jelly jelly-one" aria-hidden="true"></div>
      <div class="home-jelly jelly-two" aria-hidden="true"></div>
      <div class="home-jelly jelly-three" aria-hidden="true"></div>
      <main class="home-hero">
        <p class="home-kicker">JELLY WORD QUEST</p>
        <h2 class="art-title" aria-label="单词连连看"><span>单词</span><span>连连看</span></h2>
        <button class="home-start-button" data-action="start-game"><span>开始挑战</span></button>
      </main>
      <div class="home-ground" aria-hidden="true"><span></span><span></span><span></span></div>
      ${annotationLayer()}${screenStateBadge()}
    </section>`;
  }

  function selectScreenTemplate() {
    const firstVisit = currentState === "P01-S01";
    const lockedReview = currentState === "P01-S04";
    const allComplete = currentState === "P01-S05";
    const showContinue = currentState === "P01-S02";
    const cards = levels.map(level => {
      const unlocked = allComplete || (!firstVisit && !lockedReview) || level.id <= (firstVisit ? 1 : 3);
      const stars = allComplete ? 3 : level.id < 3 ? 3 : level.id === 3 ? 2 : 0;
      return `<button class="level-card ${level.id === currentLevel ? "is-current" : ""}" data-level="${level.id}" ${unlocked ? "" : "disabled"} aria-label="第 ${level.id} 关 ${level.name}${unlocked ? "" : "，未解锁"}">
        <span class="level-card-top"><span class="level-number">${String(level.id).padStart(2,"0")}</span><span class="level-lock">${unlocked ? `${level.size}×${level.size}` : "完成前一关解锁"}</span></span>
        <span><h4>${level.name}</h4><p>${level.theme} · ${level.time} 秒</p></span>
        <span class="level-stars" aria-label="${stars} 星">${"★".repeat(stars)}${"☆".repeat(3-stars)}</span>
      </button>`;
    }).join("");
    return `<section class="screen select-screen" id="p01-level-select" data-page-id="P01" data-doc="doc-p01" data-state-id="${currentState}">
      <header class="game-topbar">
        <div class="game-brand"><span class="jelly-mascot" aria-hidden="true"></span><div><h2>果冻寻词大冒险</h2><p>连接字母，收集果冻，探索十个世界</p></div></div>
        <div class="jelly-counter"><span class="mini-jelly" aria-hidden="true"></span><span>果冻 <strong>186</strong> 颗</span></div>
      </header>
      <div class="select-content">
        ${showContinue ? `<div class="continue-card"><div><h3>继续第 3 关 · 贝壳浅滩</h3><p>已找到 2 / 4 个单词 · 剩余 31 秒</p></div><button class="primary-game-btn" data-action="continue-level">继续冒险</button></div>` : `<div class="continue-card"><div><h3>${currentState === "P01-S06" ? "存档已安全恢复" : "从果冻苗圃开始冒险"}</h3><p>${currentState === "P01-S06" ? "原存档无法读取，已恢复默认进度和 100 颗果冻。" : "上下左右连接字母，完成第一组基础单词。"}</p></div><button class="primary-game-btn" data-level="1">开始第 1 关</button></div>`}
        <div class="level-section-title"><h3>选择关卡</h3><span>难度从直线平滑提升至多拐点迷宫</span></div>
        <div class="level-grid">${cards}</div>
      </div>
      ${annotationLayer()}${screenStateBadge()}
    </section>`;
  }

  function gameplayTemplate(preparedBoard) {
    const level = levelConfig();
    const board = preparedBoard || generateBoard(level);
    const found = game?.foundWords || new Set();
    const guideWordIndex = isBoardGuideState() ? board.wordPaths.findIndex((_, index) => !found.has(index)) : -1;
    const time = game?.time ?? CHALLENGE_TIME;
    const stateClass = currentState === "P02-S15" ? "state-fever" : "";
    const themeClass = level.id === 4 ? "theme-night" : level.id === 7 ? "theme-space" : "";
    const lastCorrectPath = game?.lastCorrectPath || [];
    const lastWrongPath = game?.lastWrongPath || [];
    const cells = board.letters.map((letter, index) => {
      const feedbackClass = lastWrongPath.includes(index) ? "is-wrong" : lastCorrectPath.includes(index) ? "is-success-path" : "";
      const isCleared = game?.foundCells?.has(index) && !lastCorrectPath.includes(index);
      const tileColor = `tile-color-${((index * 7 + level.id * 3) % 6) + 1}`;
      return `<button class="letter-cell ${tileColor} ${feedbackClass} ${isCleared ? "is-cleared" : ""}" data-cell="${index}" aria-label="${isCleared ? "已消除空位" : `第 ${Math.floor(index/level.size)+1} 行第 ${index%level.size+1} 列，字母 ${letter}`}" ${isCleared ? "disabled" : ""}>${isCleared ? "" : letter}</button>`;
    }).join("");
    const wordItems = level.words.map((entry, index) => {
      const isFound = found.has(index);
      const isClearing = isFound && game?.lastMatchedWordIndex === index;
      const burst = isClearing ? `<span class="word-burst" aria-hidden="true">${Array.from({ length: 18 }, (_, particle) => `<i style="--p:${particle}"></i>`).join("")}</span>` : "";
      const card = `<div class="word-item ${isFound ? "is-found" : ""} ${isClearing ? "is-clearing" : ""}"><span><strong>${entry[0]}</strong><span>${entry[1]}</span></span></div>${burst}`;
      return `<div class="word-slot ${isFound ? "is-complete" : ""} ${index === guideWordIndex ? "is-guide-target" : ""}" data-word="${index}">${card}</div>`;
    }).join("");
    const dangerClass = time <= 30 || currentState === "P02-S12" ? "danger" : time <= 60 || currentState === "P02-S11" ? "warning" : "";
    const hintsRemaining = game?.hints ?? MAX_HINTS;
    const totalWords = levels.reduce((sum, item) => sum + item.words.length, 0);
    const completedTotal = game?.completedWords || 0;
    const progress = Math.round((completedTotal / totalWords) * 100);
    return `<section class="screen gameplay-screen ${themeClass} ${stateClass}" id="p02-gameplay" data-page-id="P02" data-doc="doc-p02" data-state-id="${currentState}">
      <header class="hud">
        <div class="hud-left"><button class="hud-button back-button" data-action="back-challenge" aria-label="返回"><span aria-hidden="true">←</span></button></div>
        <div class="level-title-center"><div class="challenge-progress-wrap"><div class="challenge-progress" role="progressbar" aria-label="已找到 ${completedTotal} / ${totalWords} 个单词" aria-valuemin="0" aria-valuemax="${totalWords}" aria-valuenow="${completedTotal}"><span class="challenge-progress-fill" style="width:${progress}%"></span></div><b class="challenge-count">${completedTotal} / ${totalWords}</b></div></div>
        <div class="hud-right"><div class="hud-value timer-value ${dangerClass}" aria-label="剩余时间 ${formatTime(time)}"><strong id="timerValue">${formatTime(time)}</strong></div></div>
      </header>
      <div class="game-workspace">
        <aside class="target-panel"><div class="word-list">${wordItems}</div><button class="hint-button ${hintsRemaining <= 0 ? "is-empty" : ""}" data-action="hint" aria-label="${hintsRemaining > 0 ? `使用提示，剩余 ${hintsRemaining} 次` : "提示次数已用完"}"><span>提示</span><small>${hintsRemaining}</small></button></aside>
        <main class="board-panel"><div class="board-shell"><svg class="hint-path" id="hintPath" aria-hidden="true"><polyline></polyline></svg><svg class="selection-path" id="selectionPath" aria-hidden="true"><polyline></polyline></svg>${isBoardGuideState() ? `<div class="tutorial-hand" id="tutorialHand" aria-hidden="true"><span></span></div>` : ""}<div class="letter-board" style="grid-template-columns:repeat(${level.size},1fr)" role="grid" aria-label="${level.size} 乘 ${level.size} 字母棋盘">${cells}</div><div class="hint-route-status" role="status" aria-live="polite"></div></div></main>
      </div>
      ${gameToastTemplate()}
      ${celebrationTemplate()}
      ${modalTemplates()}
      ${annotationLayer()}${screenStateBadge()}
    </section>`;
  }

  function celebrationTemplate() {
    const tiers = {
      "P02-S05": [game?.encouragement || "答对啦！", "tier-1"],
      "P02-S13": [game?.encouragement || "太棒啦！", "tier-2"],
      "P02-S14": [game?.encouragement || "稳稳拿下！", "tier-3"],
      "P02-S15": [game?.encouragement || "被你找到啦！", "tier-4"]
    };
    const tier = tiers[currentState];
    const comboCopy = `COMBO ×${Math.max(1, game?.combo || 1)}`;
    const confetti = Array.from({ length: 48 }, (_, index) => `<i style="--i:${index};--x:${(index * 37) % 100}%;--delay:${(index % 8) * 24}ms"></i>`).join("");
    return `<div id="celebrationLayer" class="celebration-layer ${tier ? `is-visible ${tier[1]}` : ""}" aria-hidden="${tier ? "false" : "true"}"><div class="celebration-flash"></div><div class="celebration-rays"></div><div class="celebration-burst"></div><div class="celebration-copy"><strong>${comboCopy}</strong><span>${tier?.[0] || "答对啦！"}</span></div><div class="confetti-field">${confetti}</div></div>`;
  }

  function modalTemplates() {
    const showConfirm = activeLayer === "L03";
    return `<div class="modal-layer" id="exitConfirmModal" data-layer="L03" ${showConfirm ? "" : "hidden"}><div class="modal-card exit-confirm-card" role="dialog" aria-modal="true" aria-labelledby="exitTitle"><h3 id="exitTitle">要退出单词连连看吗？</h3><p>退出再回来，要消耗闪电值哦</p><div class="modal-actions exit-actions"><button class="primary" data-action="cancel-end">继续挑战</button><button class="danger-outline" data-action="confirm-end">退出</button></div></div></div>`;
  }

  function resultTemplate(pageId) {
    if (pageId === "P03") {
      const completed = game?.completedWords || 0;
      const total = levels.reduce((sum, item) => sum + item.words.length, 0);
      return `<section class="screen result-screen result-failure" id="p03-gameplay-timeout" data-page-id="P03" data-doc="doc-p03" data-state-id="${currentState}">${energyPill()}<div class="result-card"><div class="result-jelly failure" aria-hidden="true"></div><h2 class="result-art-title failure-title">挑战失败</h2><p>已完成 ${completed} / ${total} 个单词</p><div class="result-actions"><button class="secondary" data-action="back-home">返回首页</button><button class="primary cost-action" data-action="retry-challenge"><span>重新挑战</span><b>${lightningIcon()}${CHALLENGE_COST}</b></button></div></div>${annotationLayer()}</section>`;
    }
    const total = levels.reduce((sum, item) => sum + item.words.length, 0);
    return `<section class="screen result-screen result-success" id="p04-level-result" data-page-id="P04" data-doc="doc-p04" data-state-id="${currentState}">${energyPill()}<div class="success-rays" aria-hidden="true"></div><div class="result-card"><div class="result-jelly" aria-hidden="true"></div><h2 class="result-art-title success-title">挑战成功</h2><p>全部 ${total} 个单词已完成</p><div class="result-stats"><div class="result-stat"><span>完成单词</span><strong>${total}</strong></div><div class="result-stat"><span>剩余时间</span><strong>${formatTime(game?.time || 0)}</strong></div><div class="result-stat"><span>最高连击</span><strong>×${game?.maxCombo || 0}</strong></div></div><div class="result-actions"><button class="secondary" data-action="back-home">返回首页</button><button class="primary cost-action" data-action="restart-challenge"><span>再来一次</span><b>${lightningIcon()}${CHALLENGE_COST}</b></button></div></div>${annotationLayer()}</section>`;
  }

  function renderScreen() {
    cancelHintAnimation();
    stopTimer();
    clearTimeout(startupTimer);
    const host = document.getElementById("screenHost");
    if (!host) return;
    if (currentPage === "L00") host.innerHTML = startupLoadingTemplate();
    else if (currentPage === "P00") host.innerHTML = homeScreenTemplate();
    else if (currentPage === "P02") {
      const board = generateBoard(levelConfig());
      if (board) host.innerHTML = gameplayTemplate(board);
      else {
        currentPage = "P03";
        currentState = "P03-S01";
        activeLayer = null;
        host.innerHTML = resultTemplate("P03");
      }
    }
    else if (["P03","P04"].includes(currentPage)) host.innerHTML = resultTemplate(currentPage);
    else {
      currentPage = "P00";
      currentState = "P00-S01";
      activeLayer = null;
      host.innerHTML = homeScreenTemplate();
    }
    bindScreenInteractions();
    renderMarkers();
    if (!isExport) applyPreviewZoom();
    if (currentPage === "P02" && !activeLayer && !isBoardGuideState()) startTimer();
    if (!isExport && currentPage === "L00") scheduleStartupTransition();
    syncBackgroundMusic();
  }

  function defaultStateFor(pageId) {
    return { L00: "L00-S01", P00: "P00-S01", P02: "P02-S01", P03: "P03-S01", P04: "P04-S01" }[pageId];
  }

  function scheduleStartupTransition() {
    if (currentState === "L00-S01") startupTimer = setTimeout(() => activate("L00", "L00-S02"), 1200);
    else if (currentState === "L00-S02") startupTimer = setTimeout(() => activate("P00", "P00-S01"), 380);
    else if (currentState === "L00-S05") startupTimer = setTimeout(() => activate("L00", "L00-S01"), 850);
  }

  function ensureGame(reset) {
    if (!game || reset) {
      if (reset) levelBoards.clear();
      game = {
        stageId: currentLevel,
        time: CHALLENGE_TIME,
        hints: MAX_HINTS,
        combo: 0,
        maxCombo: 0,
        errors: 0,
        completedWords: 0,
        foundWords: new Set(),
        foundCells: new Set(),
        selected: [],
        dragging: false,
        moved: false,
        pointerStart: null,
        lastClicked: null,
        lastMatchedWordIndex: null,
        lastCorrectPath: [],
        lastWrongPath: [],
        lastCorrectWord: "",
        feedbackLocked: false,
        encouragement: "",
        sound: audioEngine.enabled
      };
    }
  }

  function applyStatePreset(stateId) {
    if (!stateId.startsWith("P02") && !stateId.startsWith("L0")) return;
    ensureGame(false);
    const reviewLayoutLevels = { "P02-S25": 1, "P02-S26": 3, "P02-S27": 5, "P02-S28": 7, "P02-S29": 10 };
    if (reviewLayoutLevels[stateId]) {
      currentLevel = reviewLayoutLevels[stateId];
      levelBoards.delete(currentLevel);
      game.stageId = currentLevel;
      game.foundWords = new Set();
      game.foundCells = new Set();
      game.selected = [];
      game.lastCorrectPath = [];
      game.lastWrongPath = [];
      game.feedbackLocked = false;
    }
    if (stateId === "P02-S11") game.time = 60;
    if (stateId === "P02-S12") game.time = 30;
    if (stateId === "P02-S10") game.hints = 0;
    if (stateId === "P02-S13") game.combo = Math.max(game.combo, 2);
    if (stateId === "P02-S14") game.combo = Math.max(game.combo, 3);
    if (stateId === "P02-S15") game.combo = Math.max(game.combo, 5);
  }

  function startNewChallenge(showTutorial) {
    clearTimeout(transitionTimer);
    currentLevel = 1;
    resetLevelConfigs();
    ensureGame(true);
    const state = showTutorial && !tutorialSeen ? "L01-S01" : "P02-S01";
    activate("P02", state);
  }

  function isBoardGuideState() {
    return currentPage === "P02" && currentState.startsWith("L01-");
  }

  function finishBoardGuideInPlace() {
    if (!isBoardGuideState()) return;
    tutorialSeen = true;
    cancelHintAnimation();
    currentState = "P02-S01";
    activeLayer = null;
    const screen = document.querySelector(".screen");
    if (screen) screen.dataset.stateId = currentState;
    document.querySelectorAll(".word-slot.is-guide-target").forEach(slot => slot.classList.remove("is-guide-target"));
    renderMarkers();
    startTimer();
    if (!isExport) {
      renderDirectory();
      renderViewerHeader();
      renderRules();
      renderMatrix();
      updateDeepLink();
    }
  }

  function startPaidChallenge(showTutorial, insufficientState) {
    if (lightning < CHALLENGE_COST) {
      activate(currentPage, insufficientState);
      showToast("闪电值不足");
      return false;
    }
    lightning -= CHALLENGE_COST;
    pendingGameToast = `已消耗 ${CHALLENGE_COST} 个闪电值`;
    startNewChallenge(showTutorial);
    setTimeout(() => { pendingGameToast = ""; document.querySelector(".game-toast")?.remove(); }, 1700);
    return true;
  }

  function advanceDifficulty() {
    if (!game || currentLevel >= levels.length) return;
    activate("P02", "P02-S24");
    clearTimeout(transitionTimer);
    transitionTimer = setTimeout(() => {
      currentLevel += 1;
      game.stageId = currentLevel;
      game.foundWords = new Set();
      game.foundCells = new Set();
      game.selected = [];
      game.dragging = false;
      game.lastClicked = null;
      game.lastMatchedWordIndex = null;
      game.lastCorrectPath = [];
      game.lastWrongPath = [];
      game.lastCorrectWord = "";
      game.feedbackLocked = false;
      activate("P02", "P02-S01");
    }, 160);
  }

  function activate(pageId, stateId, options) {
    const settings = options || {};
    const targetState = stateId || defaultStateFor(pageId);
    currentPage = pageId;
    currentState = targetState;
    activeLayer = stateById[targetState]?.layer || null;
    if (pageId === "P02") {
      ensureGame(Boolean(settings.resetGame));
      applyStatePreset(targetState);
    }
    renderScreen();
    if (pageId === "P02" && targetState === "P02-S09") animateCurrentHint();
    if (pageId === "P02" && targetState.startsWith("L01-")) requestAnimationFrame(animateFirstWordGuide);
    if (!isExport) {
      renderDirectory();
      renderViewerHeader();
      renderRules();
      renderMatrix();
      updateDeepLink();
    }
  }

  function showToast(message) {
    if (isExport) return;
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2200);
  }

  function renderViewerHeader() {
    const page = pageById[currentPage];
    const state = stateById[currentState];
    document.getElementById("previewEyebrow").textContent = `${page.id} · ${page.type}`;
    document.getElementById("previewTitle").textContent = page.name;
    const activeStateBadge = document.getElementById("activeStateBadge");
    if (activeStateBadge) activeStateBadge.textContent = currentState;
    const reviewProgress = document.getElementById("reviewProgress");
    if (reviewProgress) {
      const reviewed = rules.filter(rule => getReviewStatus(rule.id) === "confirmed").length;
      reviewProgress.textContent = `已确认 ${reviewed} / ${rules.length}`;
    }
    document.getElementById("tourStatus").textContent = currentRuleId ? `已定位 ${currentRuleId}` : `${currentState} · ${state?.name || "当前状态"}`;
    const globalSoundButton = document.getElementById("globalSoundBtn");
    if (globalSoundButton) {
      globalSoundButton.textContent = audioEngine.enabled ? "声音开" : "声音关";
      globalSoundButton.setAttribute("aria-pressed", String(audioEngine.enabled));
      globalSoundButton.setAttribute("aria-label", audioEngine.enabled ? "关闭全部声音" : "开启全部声音");
    }
    const skipDifficultyButton = document.getElementById("skipDifficultyBtn");
    if (skipDifficultyButton) {
      skipDifficultyButton.hidden = currentPage !== "P02";
      skipDifficultyButton.disabled = currentPage !== "P02" || Boolean(activeLayer) || Boolean(game?.feedbackLocked);
    }
  }

  function renderDirectory() {
    const host = document.getElementById("pageDirectory");
    if (!host) return;
    const pageGroups = pages.map(page => {
      const pageStates = states.filter(state => state.pageId === page.id && !state.layer);
      const layerStates = states.filter(state => state.pageId === page.id && state.layer);
      const stateButtons = pageStates.map(state => directoryButton(state.id, state.name, true)).join("");
      const layerButtons = layerStates.map(state => directoryButton(state.id, `${state.layer} · ${state.name}`, true)).join("");
      return `<div class="directory-group"><div class="directory-group-title"><span>${page.id} ${page.name}</span><span>${pageStates.length + layerStates.length}</span></div>${directoryButton(page.id, page.name, false)}${stateButtons}${layerButtons}</div>`;
    }).join("");
    const globals = `<div class="directory-group"><div class="directory-group-title"><span>全局模式</span><span>${globalModes.length}</span></div>${globalModes.map(item => directoryButton(item.id, item.name, true, "global")).join("")}</div>`;
    const components = `<div class="directory-group"><div class="directory-group-title"><span>组件状态</span><span>${componentStates.length}</span></div>${componentStates.map(item => directoryButton(item.id, item.name, true, "component")).join("")}</div>`;
    host.innerHTML = pageGroups + globals + components;
    const count = pages.length + states.length + globalModes.length + componentStates.length;
    document.getElementById("directoryCount").textContent = `${count} 个可评审节点`;
    host.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => activate(button.dataset.page)));
    host.querySelectorAll("[data-state]").forEach(button => button.addEventListener("click", () => {
      const state = stateById[button.dataset.state];
      activate(state.pageId, state.id);
    }));
    host.querySelectorAll("[data-global]").forEach(button => button.addEventListener("click", () => activateGlobal(button.dataset.global)));
    host.querySelectorAll("[data-component]").forEach(button => button.addEventListener("click", () => activateComponent(button.dataset.component)));
  }

  function directoryButton(id, name, child, kind) {
    const active = id === currentPage || id === currentState;
    const attr = kind === "global" ? `data-global="${id}"` : kind === "component" ? `data-component="${id}"` : id.startsWith("P") && id.length === 3 ? `data-page="${id}"` : `data-state="${id}"`;
    return `<button class="directory-item ${child ? "state-item" : ""} ${active ? "is-active" : ""}" ${attr}><span class="directory-id">${id}</span><span class="directory-name">${name}</span></button>`;
  }

  function activateGlobal(id) {
    if (id === "G05") activate("P02", "P02-S23");
    else if (id === "G04") { activate("P02", "P02-S01"); document.querySelector(".letter-cell")?.focus(); }
    else { activate("P00", "P00-S01"); showToast(`${id} 已应用到当前原型`); }
  }

  function activateComponent(id) {
    activate("P02", id === "C09" ? "P02-S06" : id === "C08" ? "P02-S05" : "P02-S01");
    showToast(`${id} ${componentStates.find(item => item.id === id)?.name}：已在核心游戏组件中定位`);
  }

  function visibleRules() {
    return rules.filter(rule => rule.pageId === currentPage && (rule.states.includes("*") || rule.states.includes(currentState)));
  }

  function renderMarkers() {
    const layer = document.querySelector(".annotation-layer");
    if (!layer) return;
    layer.innerHTML = visibleRules().map(rule => `<button class="annotation-marker ${rule.kind} ${rule.id === currentRuleId ? "is-active" : ""}" style="left:${rule.x}%;top:${rule.y}%" data-marker-rule="${rule.id}" aria-label="规则 ${rule.id}：${rule.title}">${rule.short}</button>`).join("");
    layer.querySelectorAll("[data-marker-rule]").forEach(marker => marker.addEventListener("click", event => {
      event.stopPropagation();
      selectRule(marker.dataset.markerRule, { fromMarker: true });
    }));
  }

  function roleFields(rule) {
    const shared = [field("触发", rule.trigger), field("前置条件", rule.precondition)];
    const map = {
      product: [...shared, field("业务结果", rule.result), field("来源", rule.source)],
      design: [field("即时反馈", rule.feedback), field("异常与恢复", rule.exception)],
      dev: [field("HTML 绑定", rule.binding), field("状态结果", rule.result)],
      qa: [field("验收", rule.qa), field("异常与恢复", rule.exception)],
      teaching: [field("教研关注", rule.teaching), field("来源", rule.source)]
    };
    return roleFilter === "all" ? [...shared, field("即时反馈", rule.feedback), field("结果", rule.result), field("异常与恢复", rule.exception), field("HTML 绑定", rule.binding), field("验收", rule.qa), field("教研", rule.teaching)] : map[roleFilter];
  }

  function field(label, value) {
    return `<div class="rule-field"><strong>${label}</strong><p>${value}</p></div>`;
  }

  function renderRules() {
    const state = stateById[currentState];
    const page = pageById[currentPage];
    document.getElementById("stateSummary").innerHTML = `<h2>${currentState} · ${state?.name || page.name}</h2><p>${state?.description || `${page.name}的默认页面表现。`}</p><div class="summary-meta"><span>${page.type}</span><span>${page.source}</span><span>${page.exportFile}</span>${activeLayer ? `<span>弹层 ${activeLayer}</span>` : ""}</div>`;
    const list = document.getElementById("ruleList");
    const currentRules = visibleRules();
    list.innerHTML = currentRules.length ? currentRules.map(rule => {
      const status = getReviewStatus(rule.id);
      return `<article class="rule-card ${rule.id === currentRuleId ? "is-active" : ""}" id="rule-${safeId(rule.id)}" data-rule-card="${rule.id}"><button class="rule-card-head" type="button" data-select-rule="${rule.id}"><span class="rule-code">${rule.id}</span><span class="rule-title">${rule.title}</span><span class="rule-status-dot ${status}" aria-label="${statusLabel(status)}"></span></button><div class="rule-card-body">${roleFields(rule).join("")}<div class="rule-card-actions"><button type="button" data-copy-rule="${rule.id}">复制规则</button><select data-review-rule="${rule.id}" aria-label="${rule.id} 评审状态"><option value="open" ${status === "open" ? "selected" : ""}>待评审</option><option value="confirmed" ${status === "confirmed" ? "selected" : ""}>已确认</option><option value="question" ${status === "question" ? "selected" : ""}>有疑问</option><option value="change" ${status === "change" ? "selected" : ""}>待修改</option></select></div></div></article>`;
    }).join("") : `<div class="empty-rules">该状态没有独立操作规则；状态说明和恢复路径已记录在上方。</div>`;
    list.querySelectorAll("[data-select-rule]").forEach(button => button.addEventListener("click", () => selectRule(button.dataset.selectRule)));
    list.querySelectorAll("[data-copy-rule]").forEach(button => button.addEventListener("click", event => { event.stopPropagation(); copyRule(button.dataset.copyRule); }));
    list.querySelectorAll("[data-review-rule]").forEach(select => select.addEventListener("change", () => setReviewStatus(select.dataset.reviewRule, select.value)));
    renderViewerHeader();
  }

  function safeId(value) { return value.replace(/[^a-zA-Z0-9_-]/g, "-"); }
  function statusLabel(status) { return ({ open: "待评审", confirmed: "已确认", question: "有疑问", change: "待修改" })[status] || "待评审"; }
  function storageKey(ruleId) { return `jelly-review-${ruleId}`; }
  function getReviewStatus(ruleId) { try { return localStorage.getItem(storageKey(ruleId)) || "open"; } catch (_) { return "open"; } }
  function setReviewStatus(ruleId, status) { try { localStorage.setItem(storageKey(ruleId), status); } catch (_) {} renderRules(); renderMatrix(); showToast(`${ruleId} 已标记为${statusLabel(status)}`); }

  function selectRule(ruleId, options) {
    const rule = rules.find(item => item.id === ruleId);
    if (!rule) return;
    currentRuleId = ruleId;
    const exactState = rule.states.find(state => state !== "*");
    if (rule.pageId !== currentPage || (exactState && !rule.states.includes(currentState))) {
      activate(rule.pageId, exactState || defaultStateFor(rule.pageId));
      currentRuleId = ruleId;
    }
    renderMarkers();
    renderRules();
    clearTargetHighlight();
    const target = document.querySelector(rule.target);
    if (target) {
      target.classList.add("rule-target-highlight");
      target.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    }
    document.getElementById(`rule-${safeId(ruleId)}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!options?.fromMarker) {
      document.querySelector(`[data-marker-rule="${CSS.escape(ruleId)}"]`)?.focus({ preventScroll: true });
    }
    updateDeepLink();
    renderViewerHeader();
  }

  function clearTargetHighlight() { document.querySelectorAll(".rule-target-highlight").forEach(item => item.classList.remove("rule-target-highlight")); }

  function copyRule(ruleId) {
    const rule = rules.find(item => item.id === ruleId);
    if (!rule) return;
    const text = `${rule.id} ${rule.title}\n页面/状态：${rule.pageId} / ${rule.states.join(", ")}\n前置：${rule.precondition}\n触发：${rule.trigger}\n反馈：${rule.feedback}\n结果：${rule.result}\n异常：${rule.exception}\n验收：${rule.qa}`;
    copyText(text, "规则已复制");
  }

  function copyText(text, successMessage) {
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => showToast(successMessage)).catch(() => fallbackCopy(text, successMessage));
    else fallbackCopy(text, successMessage);
  }

  function fallbackCopy(text, successMessage) {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); showToast(successMessage); } catch (_) { showToast("复制失败，请手动复制地址栏内容"); }
    area.remove();
  }

  function renderMatrix() {
    const body = document.getElementById("matrixBody");
    if (!body) return;
    body.innerHTML = rules.map(rule => `<tr><td><button type="button" data-matrix-rule="${rule.id}">${rule.id}</button></td><td>${rule.pageId}<br>${rule.states.join(" / ")}</td><td>${rule.source}</td><td>${rule.binding}</td><td>${statusLabel(getReviewStatus(rule.id))}</td></tr>`).join("");
    body.querySelectorAll("[data-matrix-rule]").forEach(button => button.addEventListener("click", () => { switchPanel("rules"); selectRule(button.dataset.matrixRule); }));
    const bound = rules.filter(rule => rule.binding && !rule.binding.includes("unfinished")).length;
    document.getElementById("matrixCoverage").textContent = `${bound} / ${rules.length} 条规则已绑定 · 0 条孤立规则`;
  }

  function switchPanel(panel) {
    const rulesPanel = document.getElementById("rulesPanel");
    const matrixPanel = document.getElementById("matrixPanel");
    const rulesTab = document.getElementById("rulesTab");
    const matrixTab = document.getElementById("matrixTab");
    const showRules = panel === "rules";
    rulesPanel.hidden = !showRules;
    matrixPanel.hidden = showRules;
    rulesTab.setAttribute("aria-selected", String(showRules));
    matrixTab.setAttribute("aria-selected", String(!showRules));
  }

  function updateDeepLink() {
    if (isExport || !history.replaceState) return;
    const params = new URLSearchParams();
    params.set("screen", currentPage);
    params.set("state", currentState);
    if (currentRuleId) params.set("rule", currentRuleId);
    params.set("markers", markersVisible ? "on" : "off");
    params.set("mode", reviewMode ? "review" : "play");
    params.set("zoom", String(Math.round(previewZoom * 100)));
    history.replaceState(null, "", `${location.pathname}?${params.toString()}`);
  }

  function setPreviewZoom(value) {
    previewZoom = Math.min(1.5, Math.max(0.5, Math.round(value * 10) / 10));
    applyPreviewZoom();
    updateDeepLink();
  }

  function applyPreviewZoom() {
    if (isExport) return;
    const host = document.getElementById("screenHost");
    const screen = host?.querySelector(".screen");
    if (!host || !screen) return;
    host.style.width = `${1024 * previewZoom}px`;
    host.style.height = `${768 * previewZoom}px`;
    screen.style.transform = `scale(${previewZoom})`;
    const value = document.getElementById("zoomValue");
    if (value) value.textContent = `${Math.round(previewZoom * 100)}%`;
    const zoomOut = document.getElementById("zoomOutBtn");
    const zoomIn = document.getElementById("zoomInBtn");
    if (zoomOut) zoomOut.disabled = previewZoom <= 0.5;
    if (zoomIn) zoomIn.disabled = previewZoom >= 1.5;
  }

  function fitPreviewToCanvas() {
    const canvas = document.getElementById("prototypeCanvas");
    if (!canvas) return;
    const availableWidth = Math.max(1, canvas.clientWidth - 24);
    const availableHeight = Math.max(1, canvas.clientHeight - 24);
    const fit = Math.min(1.25, availableWidth / 1024, availableHeight / 768);
    setPreviewZoom(fit);
  }

  function exportHandoff() {
    const payload = {
      project: "Jelly Word Quest",
      version: "0.1",
      generatedAt: new Date().toISOString(),
      pages,
      states,
      globalModes,
      componentStates,
      rules: rules.map(rule => ({ ...rule, reviewStatus: getReviewStatus(rule.id) }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "jelly-word-quest-handoff.json";
    link.click();
    URL.revokeObjectURL(url);
    showToast("交接清单已导出");
  }

  function bindScreenInteractions() {
    const screen = document.querySelector(".screen");
    if (!screen) return;
    screen.querySelector("[data-action='start-game']")?.addEventListener("click", () => {
      audioEngine.play("start");
      startPaidChallenge(true, "P00-S03");
    });
    screen.querySelector("[data-action='hint']")?.addEventListener("click", useHint);
    screen.querySelector("[data-action='back-challenge']")?.addEventListener("click", () => { audioEngine.play("pause"); activate("P02", "L03-S01"); });
    screen.querySelector("[data-action='cancel-end']")?.addEventListener("click", () => activate("P02", "P02-S01"));
    screen.querySelector("[data-action='confirm-end']")?.addEventListener("click", () => { game = null; currentLevel = 1; activate("P00", "P00-S01"); });
    screen.querySelector("[data-action='retry-challenge']")?.addEventListener("click", () => startPaidChallenge(false, "P03-S02"));
    screen.querySelector("[data-action='restart-challenge']")?.addEventListener("click", () => startPaidChallenge(false, "P04-S02"));
    screen.querySelectorAll("[data-action='back-home']").forEach(button => button.addEventListener("click", () => { game = null; currentLevel = 1; activate("P00", "P00-S01"); }));
    screen.querySelector("[data-action='network-settings']")?.addEventListener("click", () => showToast("请在设备设置中连接网络"));
    screen.querySelector("[data-action='retry-loading']")?.addEventListener("click", () => activate("L00", "L00-S05"));
    screen.querySelector("[data-action='cancel-loading']")?.addEventListener("click", () => activate("P00", "P00-S01"));
    if (currentPage === "P02") {
      bindBoardInteractions();
      if (game?.lastMatchedWordIndex !== null && game?.lastMatchedWordIndex !== undefined) requestAnimationFrame(runCorrectTransfer);
      if (game?.lastWrongPath?.length) requestAnimationFrame(runWrongFeedback);
    }
  }

  function bindBoardInteractions() {
    ensureGame(false);
    const board = document.querySelector(".letter-board");
    if (!board) return;
    syncBoardClasses();
    board.addEventListener("pointerdown", event => {
      const cell = event.target.closest("[data-cell]");
      if (!cell || activeLayer || game.feedbackLocked) return;
      if (isBoardGuideState()) finishBoardGuideInPlace();
      else cancelHintAnimation();
      const index = Number(cell.dataset.cell);
      game.dragging = true;
      game.moved = false;
      game.pointerStart = index;
      addCell(index);
      board.setPointerCapture?.(event.pointerId);
    });
    board.addEventListener("pointermove", event => {
      if (!game.dragging) return;
      const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest?.("[data-cell]");
      if (!cell || !board.contains(cell)) return;
      const index = Number(cell.dataset.cell);
      if (index !== game.selected[game.selected.length - 1]) {
        game.moved = true;
        addCell(index);
      }
    });
    board.addEventListener("pointerup", event => {
      if (!game.dragging) return;
      const cell = event.target.closest("[data-cell]");
      const index = cell ? Number(cell.dataset.cell) : null;
      game.dragging = false;
      if (game.moved) validateSelection();
      else if (game.lastClicked === index && game.selected.length > 1) validateSelection();
      else game.lastClicked = index;
    });
    board.addEventListener("pointercancel", () => cancelSelection(false));
    board.addEventListener("keydown", handleBoardKeydown);
  }

  function addCell(index) {
    const size = levelConfig().size;
    const selected = game.selected;
    if (game.foundCells.has(index)) return;
    if (!selected.length) { selected.push(index); audioEngine.play("cell", selected.length); syncBoardClasses(); return; }
    const last = selected[selected.length - 1];
    if (index === last) return;
    if (selected.length > 1 && index === selected[selected.length - 2]) { selected.pop(); syncBoardClasses(); return; }
    if (selected.includes(index)) return;
    const lastRow = Math.floor(last / size), lastCol = last % size;
    const row = Math.floor(index / size), col = index % size;
    const distance = Math.abs(row - lastRow) + Math.abs(col - lastCol);
    if (distance === 1) selected.push(index);
    else if (row === lastRow || col === lastCol) {
      const step = row === lastRow ? (col > lastCol ? 1 : -1) : (row > lastRow ? size : -size);
      for (let cursor = last + step; cursor !== index + step; cursor += step) {
        if (selected.includes(cursor)) return;
        selected.push(cursor);
      }
    }
    audioEngine.play("cell", selected.length);
    syncBoardClasses();
  }

  function syncBoardClasses() {
    document.querySelectorAll(".letter-cell").forEach(cell => {
      const index = Number(cell.dataset.cell);
      cell.classList.toggle("is-selected", game.selected.includes(index));
      const isCleared = game.foundCells.has(index) && !game.lastCorrectPath.includes(index);
      cell.classList.toggle("is-cleared", isCleared);
      cell.disabled = isCleared;
    });
    renderSelectionPath();
  }

  function renderSelectionPath() {
    const svg = document.getElementById("selectionPath");
    const shell = svg?.closest(".board-shell");
    const polyline = svg?.querySelector("polyline");
    if (!svg || !shell || !polyline || !game) return;
    const activePath = game.selected.length ? game.selected : game.lastWrongPath.length ? game.lastWrongPath : game.lastCorrectPath;
    const shellRect = shell.getBoundingClientRect();
    const scaleX = shellRect.width ? shell.offsetWidth / shellRect.width : 1;
    const scaleY = shellRect.height ? shell.offsetHeight / shellRect.height : 1;
    svg.setAttribute("viewBox", `0 0 ${shell.offsetWidth} ${shell.offsetHeight}`);
    const points = activePath.map(index => {
      const cell = shell.querySelector(`[data-cell="${index}"]`);
      if (!cell) return null;
      const rect = cell.getBoundingClientRect();
      return `${(rect.left - shellRect.left + rect.width / 2) * scaleX},${(rect.top - shellRect.top + rect.height / 2) * scaleY}`;
    }).filter(Boolean);
    polyline.setAttribute("points", points.join(" "));
    svg.classList.toggle("is-wrong", !game.selected.length && game.lastWrongPath.length > 0);
    svg.classList.toggle("is-correct", !game.selected.length && game.lastCorrectPath.length > 0);
  }

  function cancelHintAnimation() {
    hintAnimationToken += 1;
    document.querySelectorAll(".letter-cell.is-hint-route").forEach(cell => cell.classList.remove("is-hint-route"));
    const svg = document.getElementById("hintPath");
    const polyline = svg?.querySelector("polyline");
    const hand = document.getElementById("tutorialHand");
    hand?.getAnimations?.().forEach(animation => animation.cancel());
    hand?.classList.remove("is-visible");
    hand?.removeAttribute("style");
    svg?.classList.remove("is-visible", "is-complete");
    if (polyline) {
      polyline.getAnimations?.().forEach(animation => animation.cancel());
      polyline.removeAttribute("points");
      polyline.style.strokeDasharray = "";
      polyline.style.strokeDashoffset = "";
    }
  }

  function animateCurrentHint() {
    const board = generateBoard(levelConfig());
    const wordIndex = board.wordPaths.findIndex((_, index) => !game.foundWords.has(index));
    if (wordIndex < 0) return;
    animateHintPath(board.wordPaths[wordIndex], levelConfig().words[wordIndex][0]);
  }

  function animateFirstWordGuide() {
    if (!isBoardGuideState() || tutorialSeen) return;
    const board = generateBoard(levelConfig());
    const wordIndex = board.wordPaths.findIndex((_, index) => !game.foundWords.has(index));
    if (wordIndex < 0) return;
    animateHintPath(board.wordPaths[wordIndex], levelConfig().words[wordIndex][0], {
      showHand: true,
      onComplete() {
        if (!isBoardGuideState()) return;
        tutorialSeen = true;
        activate("P02", "P02-S01");
      }
    });
  }

  function animateHintPath(path, word, options) {
    const settings = options || {};
    cancelHintAnimation();
    const token = hintAnimationToken;
    const svg = document.getElementById("hintPath");
    const shell = svg?.closest(".board-shell");
    const polyline = svg?.querySelector("polyline");
    if (!svg || !shell || !polyline || !path.length) return;
    const shellRect = shell.getBoundingClientRect();
    const scaleX = shellRect.width ? shell.offsetWidth / shellRect.width : 1;
    const scaleY = shellRect.height ? shell.offsetHeight / shellRect.height : 1;
    const cells = path.map(index => shell.querySelector(`[data-cell="${index}"]`)).filter(Boolean);
    const pointData = cells.map(cell => {
      const rect = cell.getBoundingClientRect();
      return {
        x: (rect.left - shellRect.left + rect.width / 2) * scaleX,
        y: (rect.top - shellRect.top + rect.height / 2) * scaleY
      };
    });
    const points = pointData.map(point => `${point.x},${point.y}`);
    if (points.length !== path.length) return;
    svg.setAttribute("viewBox", `0 0 ${shell.offsetWidth} ${shell.offsetHeight}`);
    polyline.setAttribute("points", points.join(" "));
    svg.classList.add("is-visible");
    const status = shell.querySelector(".hint-route-status");
    if (status) status.textContent = settings.showHand ? `小手正在演示 ${word} 的正确连接轨迹` : `正在演示 ${word} 的连接路径`;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const duration = reducedMotion ? 0 : Math.max(settings.showHand ? 1800 : 900, path.length * (settings.showHand ? 520 : 260));
    const length = polyline.getTotalLength?.() || 1;
    polyline.style.strokeDasharray = `${length}`;
    polyline.style.strokeDashoffset = reducedMotion ? "0" : `${length}`;
    if (reducedMotion) {
      cells.forEach(cell => cell.classList.add("is-hint-route"));
    } else {
      polyline.animate([
        { strokeDashoffset: length },
        { strokeDashoffset: 0 }
      ], { duration: settings.showHand ? duration * .76 : duration, delay: settings.showHand ? duration * .12 : 0, easing: "linear", fill: "forwards" });
      cells.forEach((cell, index) => {
        const progress = settings.showHand && cells.length > 1 ? .12 + (index / (cells.length - 1)) * .76 : index / Math.max(1, cells.length - 1);
        setTimeout(() => {
          if (token !== hintAnimationToken) return;
          cell.classList.add("is-hint-route");
        }, progress * duration);
      });
    }
    const hand = settings.showHand ? document.getElementById("tutorialHand") : null;
    if (hand && pointData.length) {
      const handTransform = point => `translate(${point.x - 17}px, ${point.y - 20}px) rotate(-12deg)`;
      hand.classList.add("is-visible");
      if (reducedMotion) {
        hand.style.transform = handTransform(pointData[pointData.length - 1]);
      } else {
        const handKeyframes = [
          { transform: handTransform(pointData[0]), opacity: 0, offset: 0 },
          { transform: handTransform(pointData[0]), opacity: 1, offset: .08 },
          ...pointData.map((point, index) => ({
            transform: handTransform(point),
            opacity: 1,
            offset: pointData.length > 1 ? .12 + (index / (pointData.length - 1)) * .76 : .5
          })),
          { transform: handTransform(pointData[pointData.length - 1]), opacity: 0, offset: 1 }
        ];
        hand.animate(handKeyframes, { duration, easing: "linear", fill: "forwards" });
      }
    }
    setTimeout(() => {
      if (token !== hintAnimationToken) return;
      svg.classList.add("is-complete");
    }, duration);
    setTimeout(() => {
      if (token !== hintAnimationToken) return;
      if (status) status.textContent = settings.showHand ? `${word} 的棋盘轨迹引导已完成` : `${word} 的提示路径演示完毕`;
      if (typeof settings.onComplete === "function") settings.onComplete();
      else cancelHintAnimation();
    }, duration + 700);
  }

  function handleBoardKeydown(event) {
    if (game.feedbackLocked) return;
    const cell = event.target.closest("[data-cell]");
    if (!cell) return;
    if (isBoardGuideState()) finishBoardGuideInPlace();
    const size = levelConfig().size;
    const index = Number(cell.dataset.cell);
    let next = index;
    if (event.key === "ArrowRight" && index % size < size - 1) next += 1;
    else if (event.key === "ArrowLeft" && index % size > 0) next -= 1;
    else if (event.key === "ArrowDown" && index + size < size * size) next += size;
    else if (event.key === "ArrowUp" && index - size >= 0) next -= size;
    else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (game.lastClicked === index && game.selected.length > 1) validateSelection();
      else { addCell(index); game.lastClicked = index; }
      return;
    } else return;
    event.preventDefault();
    document.querySelector(`[data-cell="${next}"]`)?.focus();
  }

  function samePath(a, b) { return a.length === b.length && a.every((value, index) => value === b[index]); }

  function validateSelection() {
    if (!game.selected.length) return;
    const level = levelConfig();
    const board = generateBoard(level);
    let match = -1;
    for (let index = 0; index < board.wordPaths.length; index += 1) {
      const path = board.wordPaths[index];
      if (samePath(game.selected, path)) { match = index; break; }
    }
    if (match >= 0 && game.foundWords.has(match)) {
      audioEngine.play("wrong");
      game.lastWrongPath = [...game.selected];
      game.feedbackLocked = true;
      game.combo = 0;
      game.selected = [];
      activate("P02", "P02-S16");
      return;
    }
    if (match >= 0) {
      const selectedPath = [...game.selected];
      game.foundWords.add(match);
      board.wordPaths[match].forEach(cell => game.foundCells.add(cell));
      game.combo += 1;
      game.maxCombo = Math.max(game.maxCombo, game.combo);
      game.completedWords += 1;
      game.errors = 0;
      const word = level.words[match][0];
      game.lastMatchedWordIndex = match;
      game.lastCorrectPath = selectedPath;
      game.lastCorrectWord = word;
      game.encouragement = nextEncouragement();
      audioEngine.play(game.combo >= 5 ? "fever" : "correct");
      if (game.sound && audioEngine.enabled && "speechSynthesis" in window) {
        try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(word)); } catch (_) {}
      }
      game.selected = [];
      const nextState = game.combo >= 5 ? "P02-S15" : game.combo >= 3 ? "P02-S14" : game.combo === 2 ? "P02-S13" : "P02-S05";
      activate("P02", nextState);
      if (game.foundWords.size === level.words.length) {
        clearTimeout(transitionTimer);
        transitionTimer = setTimeout(() => {
          if (currentLevel >= levels.length) activate("P04", "P04-S01");
          else advanceDifficulty();
        }, 1000);
      }
    } else {
      audioEngine.play("wrong");
      game.lastWrongPath = [...game.selected];
      game.feedbackLocked = true;
      game.errors += 1;
      game.combo = 0;
      game.selected = [];
      const state = game.errors >= 3 ? "P02-S08" : game.errors === 2 ? "P02-S07" : "P02-S06";
      activate("P02", state);
      showAdaptiveHelp();
    }
  }

  function runCorrectTransfer() {
    const screen = document.querySelector(".gameplay-screen");
    const wordIndex = game?.lastMatchedWordIndex;
    const sourceIndex = game?.lastCorrectPath?.[game.lastCorrectPath.length - 1];
    const source = screen?.querySelector(`[data-cell="${sourceIndex}"]`);
    const target = screen?.querySelector(`.word-slot[data-word="${wordIndex}"]`);
    if (!screen || !source || !target) return;
    const screenRect = screen.getBoundingClientRect();
    const sourceRect = source.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const flight = document.createElement("div");
    flight.className = "word-flight";
    flight.innerHTML = `<span>${game.lastCorrectWord}</span><i></i><i></i><i></i><i></i><i></i><i></i>`;
    flight.style.left = `${sourceRect.left - screenRect.left + sourceRect.width / 2}px`;
    flight.style.top = `${sourceRect.top - screenRect.top + sourceRect.height / 2}px`;
    screen.appendChild(flight);
    const deltaX = targetRect.left - sourceRect.left + targetRect.width / 2 - sourceRect.width / 2;
    const deltaY = targetRect.top - sourceRect.top + targetRect.height / 2 - sourceRect.height / 2;
    flight.animate([
      { transform: "translate(-50%,-50%) scale(.35) rotate(-8deg)", opacity: 0 },
      { offset: .18, transform: "translate(-50%,-50%) scale(1.18) rotate(4deg)", opacity: 1 },
      { offset: .65, transform: `translate(calc(-50% + ${deltaX * .62}px), calc(-50% + ${deltaY * .48 - 70}px)) scale(.92) rotate(-5deg)`, opacity: 1 },
      { transform: `translate(calc(-50% + ${deltaX}px), calc(-50% + ${deltaY}px)) scale(.45) rotate(8deg)`, opacity: .25 }
    ], { duration: 420, easing: "cubic-bezier(.2,.75,.25,1)", fill: "forwards" });
    const correctCells = game.lastCorrectPath.map(index => screen.querySelector(`[data-cell="${index}"]`)).filter(Boolean);
    setTimeout(() => target.classList.add("is-impact"), 280);
    setTimeout(() => {
      target.classList.add("is-complete");
      target.querySelector(".word-item")?.classList.add("is-found");
      correctCells.forEach(cell => cell.classList.add("is-clearing-out"));
    }, 420);
    setTimeout(() => {
      target.classList.remove("is-impact");
      target.classList.add("is-complete");
      target.querySelector(".word-item")?.classList.remove("is-clearing");
      correctCells.forEach(cell => {
        cell.textContent = "";
        cell.disabled = true;
        cell.className = "letter-cell is-cleared";
        cell.setAttribute("aria-label", "已消除空位");
      });
      flight.remove();
      if (game) {
        game.lastMatchedWordIndex = null;
        game.lastCorrectPath = [];
        game.lastCorrectWord = "";
      }
      renderSelectionPath();
    }, 900);
  }

  function runWrongFeedback() {
    setTimeout(() => {
      document.querySelectorAll(".letter-cell.is-wrong").forEach(cell => cell.classList.remove("is-wrong"));
      if (game) {
        game.lastWrongPath = [];
        game.feedbackLocked = false;
      }
      renderSelectionPath();
    }, 300);
  }

  function skipCurrentDifficulty() {
    if (currentPage !== "P02" || activeLayer || !game || game.feedbackLocked) return;
    const level = levelConfig();
    const board = generateBoard(level);
    const remaining = Math.max(0, level.words.length - game.foundWords.size);
    game.completedWords += remaining;
    game.foundWords = new Set(level.words.map((_, index) => index));
    game.foundCells = new Set(board.wordPaths.flat());
    game.selected = [];
    game.lastCorrectPath = [];
    game.lastWrongPath = [];
    game.combo = 0;
    audioEngine.play("correct");
    if (currentLevel >= levels.length) activate("P04", "P04-S01");
    else advanceDifficulty();
  }

  function showAdaptiveHelp() {
    const board = generateBoard(levelConfig());
    const target = board.wordPaths.find((_, index) => !game.foundWords.has(index));
    if (!target || game.errors < 2) return;
    document.querySelector(`[data-cell="${target[0]}"]`)?.classList.add("is-hint");
    if (game.errors >= 3) document.querySelector(`[data-cell="${target[1]}"]`)?.classList.add("is-hint");
  }

  function cancelSelection(countError) {
    game.selected = [];
    game.dragging = false;
    syncBoardClasses();
    if (countError) game.errors += 1;
  }

  function useHint() {
    ensureGame(false);
    if (game.hints <= 0) {
      audioEngine.play("wrong");
      const button = document.querySelector(".hint-button");
      button?.classList.remove("is-empty-bump");
      void button?.offsetWidth;
      button?.classList.add("is-empty-bump");
      showToast("提示次数用完啦");
      return;
    }
    game.hints -= 1;
    audioEngine.play("hint");
    activate("P02", "P02-S09");
    const board = generateBoard(levelConfig());
    const wordIndex = board.wordPaths.findIndex((_, index) => !game.foundWords.has(index));
    if (wordIndex >= 0) {
      const word = levelConfig().words[wordIndex][0];
      if (game.sound && audioEngine.enabled && "speechSynthesis" in window) {
        try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(word)); } catch (_) {}
      }
    }
  }

  function toggleSound() {
    toggleGlobalSound();
  }

  function toggleGlobalSound() {
    const enabled = !audioEngine.enabled;
    audioEngine.setEnabled(enabled);
    if (game) game.sound = enabled;
    if (enabled) audioEngine.play("click");
    renderScreen();
    if (!isExport) { renderViewerHeader(); renderRules(); renderMatrix(); updateDeepLink(); }
  }

  function startTimer() {
    if (isExport || currentPage !== "P02" || activeLayer) return;
    ensureGame(false);
    stopTimer();
    timerHandle = setInterval(() => {
      game.time = Math.max(0, game.time - 1);
      const timer = document.getElementById("timerValue");
      if (timer) {
        timer.textContent = formatTime(game.time);
        const timerBox = timer.closest(".timer-value");
        if (timerBox) {
          timerBox.classList.toggle("warning", game.time <= 60 && game.time > 30);
          timerBox.classList.toggle("danger", game.time <= 30);
          timerBox.classList.toggle("critical", game.time <= 10);
          if (game.time <= 30) {
            timerBox.classList.remove("tick-shake");
            void timerBox.offsetWidth;
            timerBox.classList.add("tick-shake");
          }
        }
      }
      if (game.time <= 0) { stopTimer(); activate("P03", "P03-S01"); }
    }, 1000);
  }

  function stopTimer() { if (timerHandle) { clearInterval(timerHandle); timerHandle = null; } }

  function nextRule(direction, openOnly) {
    const candidates = rules.filter(rule => !openOnly || getReviewStatus(rule.id) !== "confirmed");
    if (!candidates.length) return;
    const index = Math.max(0, candidates.findIndex(rule => rule.id === currentRuleId));
    const next = candidates[(index + direction + candidates.length) % candidates.length];
    selectRule(next.id);
  }

  function bindViewer() {
    document.getElementById("playModeBtn").addEventListener("click", () => setMode(false));
    document.getElementById("reviewModeBtn").addEventListener("click", () => setMode(true));
    document.getElementById("markerToggle").addEventListener("change", event => {
      markersVisible = event.target.checked;
      document.body.classList.toggle("markers-off", !markersVisible);
      updateDeepLink();
    });
    document.getElementById("roleFilter").addEventListener("change", event => { roleFilter = event.target.value; renderRules(); });
    document.getElementById("copyLinkBtn").addEventListener("click", () => { updateDeepLink(); copyText(location.href, "定位链接已复制"); });
    document.getElementById("exportHandoffBtn").addEventListener("click", exportHandoff);
    document.getElementById("zoomOutBtn").addEventListener("click", () => setPreviewZoom(previewZoom - 0.1));
    document.getElementById("zoomInBtn").addEventListener("click", () => setPreviewZoom(previewZoom + 0.1));
    document.getElementById("zoomFitBtn").addEventListener("click", fitPreviewToCanvas);
    document.getElementById("globalSoundBtn").addEventListener("click", toggleGlobalSound);
    document.getElementById("skipDifficultyBtn").addEventListener("click", skipCurrentDifficulty);
    document.getElementById("prevRuleBtn").addEventListener("click", () => nextRule(-1, false));
    document.getElementById("nextRuleBtn").addEventListener("click", () => nextRule(1, false));
    document.getElementById("nextOpenRuleBtn").addEventListener("click", () => nextRule(1, true));
    document.getElementById("rulesTab").addEventListener("click", () => switchPanel("rules"));
    document.getElementById("matrixTab").addEventListener("click", () => switchPanel("matrix"));
  }

  function bindGlobalAudioGestures() {
    document.addEventListener("pointerdown", event => {
      const button = event.target.closest("button");
      if (!button) return;
      audioEngine.ensure();
      syncBackgroundMusic();
      const action = button.dataset.action;
      if (!button.classList.contains("letter-cell") && action !== "start-game" && action !== "home-sound" && action !== "sound") {
        audioEngine.play("click");
      }
    }, { capture: true });
  }

  function setMode(review) {
    reviewMode = review;
    document.body.classList.toggle("play-mode", !review);
    document.getElementById("reviewModeBtn").classList.toggle("is-active", review);
    document.getElementById("playModeBtn").classList.toggle("is-active", !review);
    document.getElementById("markerToggle").disabled = !review;
    updateDeepLink();
  }

  function restoreFromUrl() {
    const params = new URLSearchParams(location.search);
    const screen = params.get("screen");
    const state = params.get("state");
    const rule = params.get("rule");
    markersVisible = params.get("markers") !== "off";
    reviewMode = params.get("mode") === "review";
    const urlZoom = Number(params.get("zoom"));
    previewZoom = Number.isFinite(urlZoom) && urlZoom >= 50 && urlZoom <= 150 ? urlZoom / 100 : 1;
    if (pageById[screen]) currentPage = screen;
    if (stateById[state] && stateById[state].pageId === currentPage) currentState = state;
    else currentState = defaultStateFor(currentPage);
    currentRuleId = rules.some(item => item.id === rule) ? rule : null;
  }

  function initViewer() {
    restoreFromUrl();
    ensureGame(false);
    bindViewer();
    bindGlobalAudioGestures();
    document.getElementById("markerToggle").checked = markersVisible;
    document.body.classList.toggle("markers-off", !markersVisible);
    setMode(reviewMode);
    activate(currentPage, currentState);
    if (currentRuleId) setTimeout(() => selectRule(currentRuleId), 0);
  }

  function initExport() {
    currentPage = pageById[exportScreen] ? exportScreen : "P00";
    currentState = defaultStateFor(currentPage);
    ensureGame(false);
    bindGlobalAudioGestures();
    renderScreen();
  }

  window.JellyPrototype = {
    pages,
    states,
    rules,
    levels,
    audio: audioEngine,
    activate,
    startNewChallenge,
    skipCurrentDifficulty,
    getGame() { return game; },
    getLightning() { return lightning; },
    getCurrentStage() { return currentLevel; },
    getBoard(levelId) {
      const level = levels.find(item => item.id === Number(levelId));
      return level ? generateBoard(level) : null;
    },
    getLevelPlan(levelId) {
      const level = levels.find(item => item.id === Number(levelId));
      return level ? {
        id: level.id,
        size: level.size,
        wordCount: level.words.length,
        totalLetters: levelLetterTotal(level),
        letterLimit: effectiveLetterLimit(level),
        words: level.words.map(entry => [...entry]),
        discardedWords: level.discardedWords.map(item => ({ ...item, word: [...item.word] }))
      } : null;
    },
    planLevelWords(level) {
      const planned = enforceLevelCapacity(cloneLevel(level));
      return {
        words: planned.words.map(entry => [...entry]),
        totalLetters: levelLetterTotal(planned),
        letterLimit: effectiveLetterLimit(planned),
        discardedWords: planned.discardedWords.map(item => ({ ...item, word: [...item.word] }))
      };
    }
  };

  if (isExport) initExport(); else initViewer();
})();
