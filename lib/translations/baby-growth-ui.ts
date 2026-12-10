import type { LangCode } from '@/lib/language-fonts';
import type { BabySymptomChip } from '@/app/features/baby-growth/utils/symptom-chips';

export type BabyGrowthUi = {
  nav_home: string;
  nav_growth: string;
  nav_health: string;
  nav_album: string;
  nav_ai: string;
  stats_last_7_days: string;
  stats_count: string;
  months_unit: string;
  hours_unit: string;
  minutes_unit: string;
  prenatal_symptom_placeholder: string;
  checkup_months: string;
  checkup_add: string;
  checkup_edit: string;
  checkup_empty: string;
  checkup_empty_hint: string;
  checkup_delete_confirm: string;
  checkup_edit_title: string;
  checkup_add_title: string;
  checkup_normal: string;
  checkup_abnormal: string;
  checkup_dev_notes: string;
  checkup_doctor_notes: string;
  checkup_dev_prefix: string;
  checkup_doctor_prefix: string;
  checkup_saving: string;
  collapse: string;
  show_notes: string;
  vaccine_overdue: string;
  vaccine_upcoming: string;
  vaccine_done_section: string;
  reminder_vaccine_due: string;
  reminder_generic: string;
  reminder_go: string;
  reminder_dismiss: string;
  ai_key_manage: string;
  ai_ask: string;
  ai_need_key_title: string;
  ai_need_key_body: string;
  ai_need_key_privacy: string;
  ai_register_key: string;
  ai_key_required_error: string;
  ai_no_response: string;
  timer_pause: string;
  timer_resume: string;
  timer_start: string;
  timer_reset: string;
  allergy_check: string;
  solid_placeholder: string;
  allergy_placeholder: string;
  med_placeholder: string;
  frame_heart: string;
  frame_heart_soft: string;
  symptom: Record<BabySymptomChip, string>;
  diaper_color: Record<'yellow' | 'green' | 'brown' | 'red' | 'white' | 'black', string>;
  milestone: Record<string, string>;
  fetal_size: Record<number, string>;
  vaccine_name: Record<string, string>;
  vaccine_disease: Record<string, string>;
  vaccine_dose: string;
};

const LOCALE: Record<LangCode, string> = {
  ko: 'ko-KR',
  en: 'en-US',
  ja: 'ja-JP',
  'zh-CN': 'zh-CN',
  'zh-TW': 'zh-TW',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  it: 'it-IT',
  pt: 'pt-PT',
};

export function langToLocale(lang: LangCode): string {
  return LOCALE[lang] ?? 'en-US';
}

export const AI_REPLY_LANGUAGE: Record<LangCode, string> = {
  ko: 'Korean',
  en: 'English',
  ja: 'Japanese',
  'zh-CN': 'Simplified Chinese',
  'zh-TW': 'Traditional Chinese',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
};

const FETAL_KO: Record<number, string> = {
  4: '양귀비씨', 5: '참깨', 6: '렌틸콩', 7: '블루베리', 8: '콩', 9: '체리',
  10: '딸기', 11: '무화과', 12: '라임', 13: '레몬', 14: '복숭아', 15: '사과',
  16: '아보카도', 17: '배', 18: '피망', 19: '망고', 20: '바나나', 21: '당근',
  22: '파파야', 23: '자몽', 24: '옥수수', 25: '콜리플라워', 26: '상추',
  27: '브로콜리', 28: '가지', 29: '버터넛', 30: '양배추', 31: '코코넛',
  32: '호박', 33: '파인애플', 34: '메론', 35: '허니듀', 36: '로메인',
  37: '스위스차드', 38: '리크', 39: '수박', 40: '작은 호박',
};

type Pack = Omit<BabyGrowthUi, never>;

function ui(partial: Pack): BabyGrowthUi {
  return partial;
}

const ko = ui({
  nav_home: '홈', nav_growth: '성장', nav_health: '건강', nav_album: '앨범', nav_ai: 'AI',
  stats_last_7_days: '최근 7일 통계', stats_count: '{n}회', months_unit: '개월',
  hours_unit: '시간', minutes_unit: '분', prenatal_symptom_placeholder: '예) 입덧, 부종',
  checkup_months: '{n}개월', checkup_add: '추가', checkup_edit: '편집',
  checkup_empty: '아직 검진 기록이 없습니다.', checkup_empty_hint: '검진 후 기록을 추가해 보세요.',
  checkup_delete_confirm: '검진 기록을 삭제하시겠습니까?',
  checkup_edit_title: '검진 기록 편집', checkup_add_title: '검진 기록 추가',
  checkup_normal: '정상', checkup_abnormal: '이상',
  checkup_dev_notes: '발달 사항', checkup_doctor_notes: '의사 소견',
  checkup_dev_prefix: '발달', checkup_doctor_prefix: '의사 소견',
  checkup_saving: '저장 중...', collapse: '접기', show_notes: '메모 보기',
  vaccine_overdue: '지연', vaccine_upcoming: '예정', vaccine_done_section: '완료',
  reminder_vaccine_due: '예방접종 예정', reminder_generic: '알림',
  reminder_go: '바로가기', reminder_dismiss: '알림 닫기',
  ai_key_manage: '키 관리', ai_ask: '질문',
  ai_need_key_title: 'AI 육아 가이드를 사용하려면 API 키가 필요합니다',
  ai_need_key_body: 'GPT·Claude·Gemini 또는 OpenAI 호환(기타) 키를 등록하면 맞춤 육아 가이드, 일기 초안, 일과 예측을 받을 수 있습니다.',
  ai_need_key_privacy: '키는 이 기기의 localStorage에만 저장되며 서버로 전송되지 않습니다.',
  ai_register_key: '계정 설정에서 API 키 등록하기',
  ai_key_required_error: 'API 키가 필요합니다. 설정에서 키를 등록해 주세요.',
  ai_no_response: 'AI 응답을 받지 못했습니다.',
  timer_pause: '정지', timer_resume: '재개', timer_start: '시작', timer_reset: '초기화',
  allergy_check: '체크', solid_placeholder: '예) 단호박, 닭고기, 쌀',
  allergy_placeholder: '예) 두드러기, 발진, 구토', med_placeholder: '예) 타이레놀',
  frame_heart: '각진 하트', frame_heart_soft: '부드러운 하트',
  symptom: { 열: '열', 구토: '구토', 설사: '설사', 발진: '발진', 기침: '기침', 콧물: '콧물', 보챔: '보챔' },
  diaper_color: { yellow: '노랑', green: '녹색', brown: '갈색', red: '빨강', white: '흰색', black: '검정' },
  milestone: {
    tummy_time: '엎드려 고개 들기', head_control: '고개 가누기', rolls_over: '뒤집기',
    sits_with_support: '지지하고 앉기', sits_alone: '혼자 앉기', crawling: '기기',
    pulls_to_stand: '잡고 서기', first_steps: '첫 걸음', walks_alone: '혼자 걷기',
    coo: '옹알이 시작', babble: '다양한 음절 옹알이', mama_dada: '"맘마/다다" 첫 발화',
    first_word: '첫 단어', two_words: '두 단어 연결', first_smile: '첫 미소', laughs: '웃음소리',
    stranger_anxiety: '낯가림', wave_bye: '손 흔들기', parallel_play: '나란히 놀기',
    object_permanence: '물건 영속성 이해', points: '손가락 가리키기', stacks_blocks: '블록 쌓기',
    tracks_visually: '시선 추적', responds_to_sound: '소리 반응', first_solid_food: '이유식 시작',
    pincer_grasp: '손가락으로 집기 (집게잡기)', first_tooth: '첫 이가 나옴',
    sleeps_through_night: '통잠 성공', self_feeds: '혼자 먹기',
  },
  fetal_size: FETAL_KO,
  vaccine_name: {
    bcg: 'BCG', hep_b: 'B형간염', dtap: 'DTaP', ipv: 'IPV', hib: 'Hib', pcv: 'PCV',
    rota: '로타', mmr: 'MMR', var: '수두', hepa: 'A형간염', je: '일본뇌염', flu: '독감',
  },
  vaccine_disease: {
    bcg: '결핵', hep_b: 'B형간염', dtap: '디프테리아/파상풍/백일해', ipv: '폴리오',
    hib: 'Hib', pcv: '폐렴구균', rota: '로타바이러스', mmr: '홍역/유행성이하선염/풍진',
    var: '수두', hepa: 'A형간염', je: '일본뇌염', flu: '인플루엔자',
  },
  vaccine_dose: '{n}차',
});

const en: BabyGrowthUi = {
  ...ko,
  nav_home: 'Home', nav_growth: 'Growth', nav_health: 'Health', nav_album: 'Album', nav_ai: 'AI',
  stats_last_7_days: 'Last 7 days', stats_count: '{n}x', months_unit: 'mo',
  hours_unit: 'h', minutes_unit: 'min', prenatal_symptom_placeholder: 'e.g. nausea, swelling',
  checkup_months: '{n} months', checkup_add: 'Add', checkup_edit: 'Edit',
  checkup_empty: 'No checkup records yet.', checkup_empty_hint: 'Add a record after a checkup.',
  checkup_delete_confirm: 'Delete this checkup record?',
  checkup_edit_title: 'Edit checkup', checkup_add_title: 'Add checkup',
  checkup_normal: 'Normal', checkup_abnormal: 'Abnormal',
  checkup_dev_notes: 'Development notes', checkup_doctor_notes: 'Doctor notes',
  checkup_dev_prefix: 'Development', checkup_doctor_prefix: 'Doctor notes',
  checkup_saving: 'Saving...', collapse: 'Collapse', show_notes: 'Show notes',
  vaccine_overdue: 'Overdue', vaccine_upcoming: 'Upcoming', vaccine_done_section: 'Done',
  reminder_vaccine_due: 'Vaccination due', reminder_generic: 'Reminder',
  reminder_go: 'Open', reminder_dismiss: 'Dismiss reminder',
  ai_key_manage: 'Manage key', ai_ask: 'Ask',
  ai_need_key_title: 'An API key is required to use the AI parenting guide',
  ai_need_key_body: 'Add a GPT, Claude, Gemini, or OpenAI-compatible key to get parenting guidance, diary drafts, and schedule predictions.',
  ai_need_key_privacy: 'The key stays in this device’s localStorage and is not sent to our server.',
  ai_register_key: 'Add an API key in account settings',
  ai_key_required_error: 'An API key is required. Add one in settings.',
  ai_no_response: 'Could not get an AI response.',
  timer_pause: 'Pause', timer_resume: 'Resume', timer_start: 'Start', timer_reset: 'Reset',
  allergy_check: 'Check', solid_placeholder: 'e.g. pumpkin, chicken, rice',
  allergy_placeholder: 'e.g. hives, rash, vomiting', med_placeholder: 'e.g. acetaminophen',
  frame_heart: 'Sharp heart', frame_heart_soft: 'Soft heart',
  symptom: { 열: 'Fever', 구토: 'Vomiting', 설사: 'Diarrhea', 발진: 'Rash', 기침: 'Cough', 콧물: 'Runny nose', 보챔: 'Fussiness' },
  diaper_color: { yellow: 'Yellow', green: 'Green', brown: 'Brown', red: 'Red', white: 'White', black: 'Black' },
  milestone: {
    tummy_time: 'Lifts head on tummy', head_control: 'Holds head steady', rolls_over: 'Rolls over',
    sits_with_support: 'Sits with support', sits_alone: 'Sits alone', crawling: 'Crawls',
    pulls_to_stand: 'Pulls to stand', first_steps: 'First steps', walks_alone: 'Walks alone',
    coo: 'Starts cooing', babble: 'Babbles syllables', mama_dada: 'Says mama/dada',
    first_word: 'First word', two_words: 'Puts two words together', first_smile: 'First smile', laughs: 'Laughs',
    stranger_anxiety: 'Stranger anxiety', wave_bye: 'Waves bye-bye', parallel_play: 'Parallel play',
    object_permanence: 'Object permanence', points: 'Points', stacks_blocks: 'Stacks blocks',
    tracks_visually: 'Tracks visually', responds_to_sound: 'Responds to sound', first_solid_food: 'Starts solids',
    pincer_grasp: 'Pincer grasp', first_tooth: 'First tooth',
    sleeps_through_night: 'Sleeps through the night', self_feeds: 'Feeds self',
  },
  fetal_size: {
    4: 'poppy seed', 5: 'sesame seed', 6: 'lentil', 7: 'blueberry', 8: 'bean', 9: 'cherry',
    10: 'strawberry', 11: 'fig', 12: 'lime', 13: 'lemon', 14: 'peach', 15: 'apple',
    16: 'avocado', 17: 'pear', 18: 'bell pepper', 19: 'mango', 20: 'banana', 21: 'carrot',
    22: 'papaya', 23: 'grapefruit', 24: 'corn', 25: 'cauliflower', 26: 'lettuce',
    27: 'broccoli', 28: 'eggplant', 29: 'butternut squash', 30: 'cabbage', 31: 'coconut',
    32: 'squash', 33: 'pineapple', 34: 'melon', 35: 'honeydew', 36: 'romaine',
    37: 'Swiss chard', 38: 'leek', 39: 'watermelon', 40: 'small pumpkin',
  },
  vaccine_name: {
    bcg: 'BCG', hep_b: 'Hep B', dtap: 'DTaP', ipv: 'IPV', hib: 'Hib', pcv: 'PCV',
    rota: 'Rotavirus', mmr: 'MMR', var: 'Varicella', hepa: 'Hep A', je: 'JE', flu: 'Flu',
  },
  vaccine_disease: {
    bcg: 'Tuberculosis', hep_b: 'Hepatitis B', dtap: 'Diphtheria/Tetanus/Pertussis', ipv: 'Polio',
    hib: 'Hib', pcv: 'Pneumococcal', rota: 'Rotavirus', mmr: 'Measles/Mumps/Rubella',
    var: 'Varicella', hepa: 'Hepatitis A', je: 'Japanese encephalitis', flu: 'Influenza',
  },
  vaccine_dose: 'dose {n}',
};

const ja: BabyGrowthUi = {
  ...en,
  nav_home: 'ホーム', nav_growth: '成長', nav_health: '健康', nav_album: 'アルバム',
  stats_last_7_days: '直近7日の統計', stats_count: '{n}回', months_unit: 'か月',
  hours_unit: '時間', minutes_unit: '分', prenatal_symptom_placeholder: '例）つわり、むくみ',
  checkup_months: '{n}か月', checkup_add: '追加', checkup_edit: '編集',
  checkup_empty: '健診記録はまだありません。', checkup_empty_hint: '健診後に記録を追加してください。',
  checkup_delete_confirm: 'この健診記録を削除しますか？',
  checkup_edit_title: '健診記録の編集', checkup_add_title: '健診記録の追加',
  checkup_normal: '正常', checkup_abnormal: '異常',
  checkup_dev_notes: '発達事項', checkup_doctor_notes: '医師所見',
  checkup_dev_prefix: '発達', checkup_doctor_prefix: '医師所見',
  checkup_saving: '保存中...', collapse: '閉じる', show_notes: 'メモを見る',
  vaccine_overdue: '遅延', vaccine_upcoming: '予定', vaccine_done_section: '完了',
  reminder_vaccine_due: '予防接種の予定', reminder_generic: '通知',
  reminder_go: '開く', reminder_dismiss: '通知を閉じる',
  ai_key_manage: 'キー管理', ai_ask: '質問',
  ai_need_key_title: 'AI育児ガイドを使うにはAPIキーが必要です',
  ai_need_key_body: 'GPT・Claude・GeminiまたはOpenAI互換キーを登録すると、育児ガイド、日記下書き、予定予測を利用できます。',
  ai_need_key_privacy: 'キーはこの端末のlocalStorageにのみ保存され、サーバーには送られません。',
  ai_register_key: 'アカウント設定でAPIキーを登録',
  ai_key_required_error: 'APIキーが必要です。設定で登録してください。',
  ai_no_response: 'AIの応答を受け取れませんでした。',
  timer_pause: '停止', timer_resume: '再開', timer_start: '開始', timer_reset: 'リセット',
  allergy_check: '記録', solid_placeholder: '例）かぼちゃ、鶏肉、米',
  allergy_placeholder: '例）じんましん、発疹、嘔吐', med_placeholder: '例）解熱剤',
  frame_heart: '角のあるハート', frame_heart_soft: 'やわらかいハート',
  symptom: { 열: '発熱', 구토: '嘔吐', 설사: '下痢', 발진: '発疹', 기침: '咳', 콧물: '鼻水', 보챔: 'ぐずり' },
  diaper_color: { yellow: '黄色', green: '緑', brown: '茶色', red: '赤', white: '白', black: '黒' },
  milestone: {
    tummy_time: 'うつ伏せで頭を上げる', head_control: '首がすわる', rolls_over: '寝返り',
    sits_with_support: '支えて座る', sits_alone: 'ひとりで座る', crawling: 'はいはい',
    pulls_to_stand: 'つかまり立ち', first_steps: '初めての一歩', walks_alone: 'ひとり歩き',
    coo: 'クーイング開始', babble: '音節の喃語', mama_dada: 'ママ・ダダの発話',
    first_word: '初めての単語', two_words: '二語文', first_smile: '初めての笑顔', laughs: '笑い声',
    stranger_anxiety: '人見知り', wave_bye: 'バイバイ', parallel_play: '並行遊び',
    object_permanence: '物の永続性', points: '指さし', stacks_blocks: '積み木',
    tracks_visually: '視線の追従', responds_to_sound: '音への反応', first_solid_food: '離乳食開始',
    pincer_grasp: '指でつまむ', first_tooth: '初めての歯',
    sleeps_through_night: '夜通し眠る', self_feeds: 'ひとりで食べる',
  },
  fetal_size: {
    4: 'ケシの実', 5: 'ごま', 6: 'レンズ豆', 7: 'ブルーベリー', 8: '豆', 9: 'さくらんぼ',
    10: 'いちご', 11: 'いちじく', 12: 'ライム', 13: 'レモン', 14: 'もも', 15: 'りんご',
    16: 'アボカド', 17: 'なし', 18: 'ピーマン', 19: 'マンゴー', 20: 'バナナ', 21: 'にんじん',
    22: 'パパイヤ', 23: 'グレープフルーツ', 24: 'とうもろこし', 25: 'カリフラワー', 26: 'レタス',
    27: 'ブロッコリー', 28: 'なす', 29: 'バターナッツ', 30: 'キャベツ', 31: 'ココナッツ',
    32: 'かぼちゃ', 33: 'パイナップル', 34: 'メロン', 35: 'ハネデュー', 36: 'ロメインレタス',
    37: 'スイスチャード', 38: 'リーキ', 39: 'すいか', 40: '小さなかぼちゃ',
  },
  vaccine_name: {
    bcg: 'BCG', hep_b: 'B型肝炎', dtap: 'DTaP', ipv: 'IPV', hib: 'Hib', pcv: 'PCV',
    rota: 'ロタ', mmr: 'MMR', var: '水痘', hepa: 'A型肝炎', je: '日本脳炎', flu: 'インフル',
  },
  vaccine_disease: {
    bcg: '結核', hep_b: 'B型肝炎', dtap: 'ジフテリア/破傷風/百日咳', ipv: 'ポリオ',
    hib: 'Hib', pcv: '肺炎球菌', rota: 'ロタウイルス', mmr: '麻疹/おたふく/風疹',
    var: '水痘', hepa: 'A型肝炎', je: '日本脳炎', flu: 'インフルエンザ',
  },
  vaccine_dose: '{n}回目',
};

const zhCN: BabyGrowthUi = {
  ...en,
  nav_home: '首页', nav_growth: '成长', nav_health: '健康', nav_album: '相册',
  stats_last_7_days: '近7天统计', stats_count: '{n}次', months_unit: '个月',
  hours_unit: '小时', minutes_unit: '分钟', prenatal_symptom_placeholder: '例如：孕吐、水肿',
  checkup_months: '{n}个月', checkup_add: '添加', checkup_edit: '编辑',
  checkup_empty: '还没有体检记录。', checkup_empty_hint: '体检后可以添加记录。',
  checkup_delete_confirm: '要删除这条体检记录吗？',
  checkup_edit_title: '编辑体检记录', checkup_add_title: '添加体检记录',
  checkup_normal: '正常', checkup_abnormal: '异常',
  checkup_dev_notes: '发育情况', checkup_doctor_notes: '医生意见',
  checkup_dev_prefix: '发育', checkup_doctor_prefix: '医生意见',
  checkup_saving: '保存中...', collapse: '收起', show_notes: '查看备注',
  vaccine_overdue: '逾期', vaccine_upcoming: '待接种', vaccine_done_section: '已完成',
  reminder_vaccine_due: '疫苗接种提醒', reminder_generic: '提醒',
  reminder_go: '前往', reminder_dismiss: '关闭提醒',
  ai_key_manage: '管理密钥', ai_ask: '提问',
  ai_need_key_title: '使用 AI 育儿指南需要 API 密钥',
  ai_need_key_body: '登记 GPT、Claude、Gemini 或 OpenAI 兼容密钥后，可获得育儿指南、日记草稿和作息预测。',
  ai_need_key_privacy: '密钥只保存在本机 localStorage，不会发送到我们的服务器。',
  ai_register_key: '在账户设置中登记 API 密钥',
  ai_key_required_error: '需要 API 密钥，请在设置中登记。',
  ai_no_response: '未能获取 AI 回复。',
  timer_pause: '暂停', timer_resume: '继续', timer_start: '开始', timer_reset: '重置',
  allergy_check: '勾选', solid_placeholder: '例如：南瓜、鸡肉、米饭',
  allergy_placeholder: '例如：荨麻疹、皮疹、呕吐', med_placeholder: '例如：对乙酰氨基酚',
  frame_heart: '尖角爱心', frame_heart_soft: '柔和爱心',
  symptom: { 열: '发热', 구토: '呕吐', 설사: '腹泻', 발진: '皮疹', 기침: '咳嗽', 콧물: '流涕', 보챔: '烦躁' },
  diaper_color: { yellow: '黄色', green: '绿色', brown: '棕色', red: '红色', white: '白色', black: '黑色' },
  milestone: {
    tummy_time: '俯卧抬头', head_control: '头部稳定', rolls_over: '翻身',
    sits_with_support: '扶坐', sits_alone: '独坐', crawling: '爬行',
    pulls_to_stand: '扶站', first_steps: '迈出第一步', walks_alone: '独走',
    coo: '开始咿呀', babble: '音节咿呀', mama_dada: '叫妈妈/爸爸',
    first_word: '第一个词', two_words: '两个词连用', first_smile: '第一次微笑', laughs: '笑声',
    stranger_anxiety: '认生', wave_bye: '挥手再见', parallel_play: '平行游戏',
    object_permanence: '物体恒存', points: '用手指物', stacks_blocks: '叠积木',
    tracks_visually: '视觉追踪', responds_to_sound: '对声音有反应', first_solid_food: '开始辅食',
    pincer_grasp: '钳形抓握', first_tooth: '长出第一颗牙',
    sleeps_through_night: '整夜安睡', self_feeds: '自己吃饭',
  },
  fetal_size: {
    4: '罂粟籽', 5: '芝麻', 6: '扁豆', 7: '蓝莓', 8: '豆子', 9: '樱桃',
    10: '草莓', 11: '无花果', 12: '青柠', 13: '柠檬', 14: '桃子', 15: '苹果',
    16: '牛油果', 17: '梨', 18: '甜椒', 19: '芒果', 20: '香蕉', 21: '胡萝卜',
    22: '木瓜', 23: '葡萄柚', 24: '玉米', 25: '花椰菜', 26: '生菜',
    27: '西兰花', 28: '茄子', 29: '奶油南瓜', 30: '卷心菜', 31: '椰子',
    32: '南瓜', 33: '菠萝', 34: '甜瓜', 35: '蜜瓜', 36: '罗马生菜',
    37: '瑞士甜菜', 38: '韭葱', 39: '西瓜', 40: '小南瓜',
  },
  vaccine_name: {
    bcg: '卡介苗', hep_b: '乙肝', dtap: '百白破', ipv: '脊灰', hib: 'Hib', pcv: '肺炎球菌',
    rota: '轮状病毒', mmr: '麻腮风', var: '水痘', hepa: '甲肝', je: '乙脑', flu: '流感',
  },
  vaccine_disease: {
    bcg: '结核', hep_b: '乙型肝炎', dtap: '白喉/破伤风/百日咳', ipv: '脊髓灰质炎',
    hib: 'Hib', pcv: '肺炎球菌', rota: '轮状病毒', mmr: '麻疹/腮腺炎/风疹',
    var: '水痘', hepa: '甲型肝炎', je: '乙型脑炎', flu: '流感',
  },
  vaccine_dose: '第{n}剂',
};

const zhTW: BabyGrowthUi = {
  ...zhCN,
  nav_home: '首頁', nav_growth: '成長', nav_health: '健康', nav_album: '相簿',
  stats_last_7_days: '近7天統計', stats_count: '{n}次',
  hours_unit: '小時', minutes_unit: '分鐘', prenatal_symptom_placeholder: '例如：孕吐、水腫',
  checkup_empty: '還沒有健檢紀錄。', checkup_empty_hint: '健檢後可以新增紀錄。',
  checkup_delete_confirm: '要刪除這筆健檢紀錄嗎？',
  checkup_edit_title: '編輯健檢紀錄', checkup_add_title: '新增健檢紀錄',
  checkup_dev_notes: '發展事項', checkup_doctor_notes: '醫師意見',
  checkup_saving: '儲存中...', collapse: '收合', show_notes: '查看備註',
  vaccine_overdue: '逾期', vaccine_upcoming: '待接種', vaccine_done_section: '已完成',
  reminder_vaccine_due: '預防接種提醒', reminder_generic: '提醒',
  reminder_go: '前往', reminder_dismiss: '關閉提醒',
  ai_key_manage: '管理金鑰', ai_ask: '提問',
  ai_need_key_title: '使用 AI 育兒指南需要 API 金鑰',
  ai_need_key_body: '登記 GPT、Claude、Gemini 或 OpenAI 相容金鑰後，可取得育兒指南、日記草稿與作息預測。',
  ai_need_key_privacy: '金鑰只保存在本機 localStorage，不會傳到我們的伺服器。',
  ai_register_key: '在帳戶設定中登記 API 金鑰',
  ai_key_required_error: '需要 API 金鑰，請在設定中登記。',
  ai_no_response: '未能取得 AI 回覆。',
  timer_pause: '暫停', timer_resume: '繼續', timer_start: '開始', timer_reset: '重設',
  frame_heart: '尖角愛心', frame_heart_soft: '柔和愛心',
  symptom: { 열: '發燒', 구토: '嘔吐', 설사: '腹瀉', 발진: '皮疹', 기침: '咳嗽', 콧물: '流鼻水', 보챔: '煩躁' },
  vaccine_dose: '第{n}劑',
  months_unit: '個月',
  checkup_months: '{n}個月',
  checkup_add: '新增',
  checkup_edit: '編輯',
  checkup_normal: '正常',
  checkup_abnormal: '異常',
  checkup_dev_prefix: '發展',
  checkup_doctor_prefix: '醫師意見',
  allergy_check: '勾選',
  solid_placeholder: '例如：南瓜、雞肉、米飯',
  allergy_placeholder: '例如：蕁麻疹、皮疹、嘔吐',
  med_placeholder: '例如：乙醯胺酚',
  diaper_color: { yellow: '黃色', green: '綠色', brown: '棕色', red: '紅色', white: '白色', black: '黑色' },
  milestone: {
    tummy_time: '趴臥抬頭', head_control: '頭部穩定', rolls_over: '翻身',
    sits_with_support: '扶坐', sits_alone: '獨坐', crawling: '爬行',
    pulls_to_stand: '扶站', first_steps: '踏出第一步', walks_alone: '獨走',
    coo: '開始咿呀', babble: '音節咿呀', mama_dada: '叫媽媽/爸爸',
    first_word: '第一個詞', two_words: '兩個詞連用', first_smile: '第一次微笑', laughs: '笑聲',
    stranger_anxiety: '認生', wave_bye: '揮手再見', parallel_play: '平行遊戲',
    object_permanence: '物體恆存', points: '用手指物', stacks_blocks: '疊積木',
    tracks_visually: '視覺追蹤', responds_to_sound: '對聲音有反應', first_solid_food: '開始副食品',
    pincer_grasp: '鉗形抓握', first_tooth: '長出第一顆牙',
    sleeps_through_night: '整夜安睡', self_feeds: '自己吃飯',
  },
  fetal_size: {
    4: '罌粟籽', 5: '芝麻', 6: '扁豆', 7: '藍莓', 8: '豆子', 9: '櫻桃',
    10: '草莓', 11: '無花果', 12: '青檸', 13: '檸檬', 14: '桃子', 15: '蘋果',
    16: '酪梨', 17: '梨', 18: '甜椒', 19: '芒果', 20: '香蕉', 21: '胡蘿蔔',
    22: '木瓜', 23: '葡萄柚', 24: '玉米', 25: '花椰菜', 26: '生菜',
    27: '青花菜', 28: '茄子', 29: '奶油南瓜', 30: '高麗菜', 31: '椰子',
    32: '南瓜', 33: '鳳梨', 34: '甜瓜', 35: '蜜瓜', 36: '蘿蔓生菜',
    37: '瑞士甜菜', 38: '韭蔥', 39: '西瓜', 40: '小南瓜',
  },
  vaccine_name: {
    bcg: '卡介苗', hep_b: 'B肝', dtap: '百白破', ipv: '小兒麻痺', hib: 'Hib', pcv: '肺炎球菌',
    rota: '輪狀病毒', mmr: 'MMR', var: '水痘', hepa: 'A肝', je: '日本腦炎', flu: '流感',
  },
  vaccine_disease: {
    bcg: '結核', hep_b: 'B型肝炎', dtap: '白喉/破傷風/百日咳', ipv: '小兒麻痺',
    hib: 'Hib', pcv: '肺炎球菌', rota: '輪狀病毒', mmr: '麻疹/腮腺炎/德國麻疹',
    var: '水痘', hepa: 'A型肝炎', je: '日本腦炎', flu: '流感',
  },
};

const es: BabyGrowthUi = {
  ...en,
  nav_home: 'Inicio', nav_growth: 'Crecimiento', nav_health: 'Salud', nav_album: 'Álbum',
  stats_last_7_days: 'Últimos 7 días', stats_count: '{n} veces', months_unit: 'meses',
  hours_unit: 'h', minutes_unit: 'min', prenatal_symptom_placeholder: 'ej. náuseas, hinchazón',
  checkup_months: '{n} meses', checkup_add: 'Añadir', checkup_edit: 'Editar',
  checkup_empty: 'Aún no hay revisiones.', checkup_empty_hint: 'Añade un registro después de la revisión.',
  checkup_delete_confirm: '¿Eliminar este registro de revisión?',
  checkup_edit_title: 'Editar revisión', checkup_add_title: 'Añadir revisión',
  checkup_normal: 'Normal', checkup_abnormal: 'Anormal',
  checkup_dev_notes: 'Desarrollo', checkup_doctor_notes: 'Notas del médico',
  checkup_dev_prefix: 'Desarrollo', checkup_doctor_prefix: 'Notas del médico',
  checkup_saving: 'Guardando...', collapse: 'Plegar', show_notes: 'Ver notas',
  vaccine_overdue: 'Atrasadas', vaccine_upcoming: 'Próximas', vaccine_done_section: 'Hechas',
  reminder_vaccine_due: 'Vacuna pendiente', reminder_generic: 'Aviso',
  reminder_go: 'Ir', reminder_dismiss: 'Cerrar aviso',
  ai_key_manage: 'Gestionar clave', ai_ask: 'Preguntar',
  ai_need_key_title: 'Se necesita una clave API para la guía de crianza',
  ai_need_key_body: 'Registra una clave GPT, Claude, Gemini u OpenAI compatible para obtener guía, borradores de diario y predicciones.',
  ai_need_key_privacy: 'La clave se guarda solo en el localStorage de este dispositivo.',
  ai_register_key: 'Registrar clave API en ajustes de cuenta',
  ai_key_required_error: 'Se necesita una clave API. Regístrala en ajustes.',
  ai_no_response: 'No se pudo obtener respuesta de la IA.',
  timer_pause: 'Pausa', timer_resume: 'Reanudar', timer_start: 'Iniciar', timer_reset: 'Reiniciar',
  allergy_check: 'Marcar', solid_placeholder: 'ej. calabaza, pollo, arroz',
  allergy_placeholder: 'ej. urticaria, sarpullido, vómito', med_placeholder: 'ej. paracetamol',
  frame_heart: 'Corazón angular', frame_heart_soft: 'Corazón suave',
  symptom: { 열: 'Fiebre', 구토: 'Vómito', 설사: 'Diarrea', 발진: 'Sarpullido', 기침: 'Tos', 콧물: 'Mocos', 보챔: 'Irritabilidad' },
  diaper_color: { yellow: 'Amarillo', green: 'Verde', brown: 'Marrón', red: 'Rojo', white: 'Blanco', black: 'Negro' },
  milestone: {
    tummy_time: 'Levanta la cabeza boca abajo', head_control: 'Sostiene la cabeza', rolls_over: 'Se da la vuelta',
    sits_with_support: 'Se sienta con apoyo', sits_alone: 'Se sienta solo', crawling: 'Gatea',
    pulls_to_stand: 'Se pone de pie con apoyo', first_steps: 'Primeros pasos', walks_alone: 'Camina solo',
    coo: 'Empieza a gorjear', babble: 'Balbucea sílabas', mama_dada: 'Dice mamá/papá',
    first_word: 'Primera palabra', two_words: 'Une dos palabras', first_smile: 'Primera sonrisa', laughs: 'Se ríe',
    stranger_anxiety: 'Ansiedad ante extraños', wave_bye: 'Dice adiós con la mano', parallel_play: 'Juego paralelo',
    object_permanence: 'Permanencia del objeto', points: 'Señala', stacks_blocks: 'Apila bloques',
    tracks_visually: 'Sigue con la mirada', responds_to_sound: 'Responde al sonido', first_solid_food: 'Empieza sólidos',
    pincer_grasp: 'Pinza', first_tooth: 'Primer diente',
    sleeps_through_night: 'Duerme toda la noche', self_feeds: 'Come solo',
  },
  fetal_size: {
    4: 'semilla de amapola', 5: 'sésamo', 6: 'lenteja', 7: 'arándano', 8: 'frijol', 9: 'cereza',
    10: 'fresa', 11: 'higo', 12: 'lima', 13: 'limón', 14: 'melocotón', 15: 'manzana',
    16: 'aguacate', 17: 'pera', 18: 'pimiento', 19: 'mango', 20: 'plátano', 21: 'zanahoria',
    22: 'papaya', 23: 'pomelo', 24: 'maíz', 25: 'coliflor', 26: 'lechuga',
    27: 'brócoli', 28: 'berenjena', 29: 'calabaza', 30: 'repollo', 31: 'coco',
    32: 'calabaza', 33: 'piña', 34: 'melón', 35: 'melón verde', 36: 'lechuga romana',
    37: 'acelga', 38: 'puerro', 39: 'sandía', 40: 'calabaza pequeña',
  },
  vaccine_name: {
    bcg: 'BCG', hep_b: 'Hep B', dtap: 'DTaP', ipv: 'IPV', hib: 'Hib', pcv: 'PCV',
    rota: 'Rotavirus', mmr: 'SRP', var: 'Varicela', hepa: 'Hep A', je: 'EJ', flu: 'Gripe',
  },
  vaccine_disease: {
    bcg: 'Tuberculosis', hep_b: 'Hepatitis B', dtap: 'Difteria/Tétanos/Tosferina', ipv: 'Polio',
    hib: 'Hib', pcv: 'Neumococo', rota: 'Rotavirus', mmr: 'Sarampión/Paperas/Rubéola',
    var: 'Varicela', hepa: 'Hepatitis A', je: 'Encefalitis japonesa', flu: 'Gripe',
  },
  vaccine_dose: 'dosis {n}',
};

const fr: BabyGrowthUi = {
  ...en,
  nav_home: 'Accueil', nav_growth: 'Croissance', nav_health: 'Santé', nav_album: 'Album',
  stats_last_7_days: '7 derniers jours', stats_count: '{n} fois', months_unit: 'mois',
  hours_unit: 'h', minutes_unit: 'min', prenatal_symptom_placeholder: 'ex. nausées, gonflement',
  checkup_months: '{n} mois', checkup_add: 'Ajouter', checkup_edit: 'Modifier',
  checkup_empty: 'Aucune visite pour le moment.', checkup_empty_hint: 'Ajoutez un suivi après la visite.',
  checkup_delete_confirm: 'Supprimer ce suivi de visite ?',
  checkup_edit_title: 'Modifier la visite', checkup_add_title: 'Ajouter une visite',
  checkup_normal: 'Normal', checkup_abnormal: 'Anormal',
  checkup_dev_notes: 'Développement', checkup_doctor_notes: 'Avis du médecin',
  checkup_dev_prefix: 'Développement', checkup_doctor_prefix: 'Avis du médecin',
  checkup_saving: 'Enregistrement...', collapse: 'Réduire', show_notes: 'Voir les notes',
  vaccine_overdue: 'En retard', vaccine_upcoming: 'À venir', vaccine_done_section: 'Faits',
  reminder_vaccine_due: 'Vaccin prévu', reminder_generic: 'Rappel',
  reminder_go: 'Ouvrir', reminder_dismiss: 'Fermer le rappel',
  ai_key_manage: 'Gérer la clé', ai_ask: 'Demander',
  ai_need_key_title: 'Une clé API est nécessaire pour le guide parental',
  ai_need_key_body: 'Ajoutez une clé GPT, Claude, Gemini ou compatible OpenAI pour les conseils, brouillons et prévisions.',
  ai_need_key_privacy: 'La clé reste dans le localStorage de cet appareil.',
  ai_register_key: 'Ajouter une clé API dans les réglages du compte',
  ai_key_required_error: 'Une clé API est nécessaire. Ajoutez-la dans les réglages.',
  ai_no_response: 'Impossible d’obtenir une réponse de l’IA.',
  timer_pause: 'Pause', timer_resume: 'Reprendre', timer_start: 'Démarrer', timer_reset: 'Réinitialiser',
  allergy_check: 'Cocher', solid_placeholder: 'ex. courge, poulet, riz',
  allergy_placeholder: 'ex. urticaire, éruption, vomissement', med_placeholder: 'ex. paracétamol',
  frame_heart: 'Cœur anguleux', frame_heart_soft: 'Cœur doux',
  symptom: { 열: 'Fièvre', 구토: 'Vomissement', 설사: 'Diarrhée', 발진: 'Éruption', 기침: 'Toux', 콧물: 'Nez qui coule', 보챔: 'Agitation' },
  diaper_color: { yellow: 'Jaune', green: 'Vert', brown: 'Marron', red: 'Rouge', white: 'Blanc', black: 'Noir' },
  milestone: {
    tummy_time: 'Lève la tête sur le ventre', head_control: 'Tient sa tête', rolls_over: 'Se retourne',
    sits_with_support: 'S’assoit avec aide', sits_alone: 'S’assoit seul', crawling: 'Rampe',
    pulls_to_stand: 'Se met debout', first_steps: 'Premiers pas', walks_alone: 'Marche seul',
    coo: 'Commence à gazouiller', babble: 'Babillage', mama_dada: 'Dit maman/papa',
    first_word: 'Premier mot', two_words: 'Assemble deux mots', first_smile: 'Premier sourire', laughs: 'Rit',
    stranger_anxiety: 'Peur des inconnus', wave_bye: 'Fait au revoir', parallel_play: 'Jeu parallèle',
    object_permanence: 'Permanence de l’objet', points: 'Pointe du doigt', stacks_blocks: 'Empile des cubes',
    tracks_visually: 'Suit du regard', responds_to_sound: 'Réagit au son', first_solid_food: 'Début des solides',
    pincer_grasp: 'Pince', first_tooth: 'Première dent',
    sleeps_through_night: 'Dort toute la nuit', self_feeds: 'Mange seul',
  },
  fetal_size: {
    4: 'graine de pavot', 5: 'sésame', 6: 'lentille', 7: 'myrtille', 8: 'haricot', 9: 'cerise',
    10: 'fraise', 11: 'figue', 12: 'citron vert', 13: 'citron', 14: 'pêche', 15: 'pomme',
    16: 'avocat', 17: 'poire', 18: 'poivron', 19: 'mangue', 20: 'banane', 21: 'carotte',
    22: 'papaye', 23: 'pamplemousse', 24: 'maïs', 25: 'chou-fleur', 26: 'laitue',
    27: 'brocoli', 28: 'aubergine', 29: 'courge', 30: 'chou', 31: 'noix de coco',
    32: 'courge', 33: 'ananas', 34: 'melon', 35: 'melon miel', 36: 'romaine',
    37: 'blette', 38: 'poireau', 39: 'pastèque', 40: 'petite citrouille',
  },
  vaccine_name: {
    bcg: 'BCG', hep_b: 'Hép. B', dtap: 'DTCa', ipv: 'VPI', hib: 'Hib', pcv: 'PCV',
    rota: 'Rotavirus', mmr: 'ROR', var: 'Varicelle', hepa: 'Hép. A', je: 'EJ', flu: 'Grippe',
  },
  vaccine_disease: {
    bcg: 'Tuberculose', hep_b: 'Hépatite B', dtap: 'Diphtérie/Tétanos/Coqueluche', ipv: 'Polio',
    hib: 'Hib', pcv: 'Pneumocoque', rota: 'Rotavirus', mmr: 'Rougeole/Oreillons/Rubéole',
    var: 'Varicelle', hepa: 'Hépatite A', je: 'Encéphalite japonaise', flu: 'Grippe',
  },
  vaccine_dose: 'dose {n}',
};

const de: BabyGrowthUi = {
  ...en,
  nav_home: 'Start', nav_growth: 'Wachstum', nav_health: 'Gesundheit', nav_album: 'Album',
  stats_last_7_days: 'Letzte 7 Tage', stats_count: '{n}×', months_unit: 'Monate',
  hours_unit: 'Std.', minutes_unit: 'Min.', prenatal_symptom_placeholder: 'z. B. Übelkeit, Schwellung',
  checkup_months: '{n} Monate', checkup_add: 'Hinzufügen', checkup_edit: 'Bearbeiten',
  checkup_empty: 'Noch keine Vorsorgeeinträge.', checkup_empty_hint: 'Nach der Untersuchung einen Eintrag hinzufügen.',
  checkup_delete_confirm: 'Diesen Vorsorgeeintrag löschen?',
  checkup_edit_title: 'Vorsorge bearbeiten', checkup_add_title: 'Vorsorge hinzufügen',
  checkup_normal: 'Normal', checkup_abnormal: 'Auffällig',
  checkup_dev_notes: 'Entwicklung', checkup_doctor_notes: 'Arztnotiz',
  checkup_dev_prefix: 'Entwicklung', checkup_doctor_prefix: 'Arztnotiz',
  checkup_saving: 'Speichern...', collapse: 'Einklappen', show_notes: 'Notizen anzeigen',
  vaccine_overdue: 'Überfällig', vaccine_upcoming: 'Geplant', vaccine_done_section: 'Erledigt',
  reminder_vaccine_due: 'Impfung fällig', reminder_generic: 'Hinweis',
  reminder_go: 'Öffnen', reminder_dismiss: 'Hinweis schließen',
  ai_key_manage: 'Schlüssel verwalten', ai_ask: 'Fragen',
  ai_need_key_title: 'Für den KI-Elternratgeber wird ein API-Schlüssel benötigt',
  ai_need_key_body: 'Mit einem GPT-, Claude-, Gemini- oder OpenAI-kompatiblen Schlüssel gibt es Ratschläge, Tagebuchentwürfe und Tagesprognosen.',
  ai_need_key_privacy: 'Der Schlüssel bleibt nur im localStorage dieses Geräts.',
  ai_register_key: 'API-Schlüssel in den Kontoeinstellungen hinterlegen',
  ai_key_required_error: 'Ein API-Schlüssel ist erforderlich. Bitte in den Einstellungen hinterlegen.',
  ai_no_response: 'Keine KI-Antwort erhalten.',
  timer_pause: 'Pause', timer_resume: 'Weiter', timer_start: 'Start', timer_reset: 'Zurücksetzen',
  allergy_check: 'Prüfen', solid_placeholder: 'z. B. Kürbis, Huhn, Reis',
  allergy_placeholder: 'z. B. Nesselsucht, Ausschlag, Erbrechen', med_placeholder: 'z. B. Paracetamol',
  frame_heart: 'Eckiges Herz', frame_heart_soft: 'Weiches Herz',
  symptom: { 열: 'Fieber', 구토: 'Erbrechen', 설사: 'Durchfall', 발진: 'Ausschlag', 기침: 'Husten', 콧물: 'Schnupfen', 보챔: 'Unruhe' },
  diaper_color: { yellow: 'Gelb', green: 'Grün', brown: 'Braun', red: 'Rot', white: 'Weiß', black: 'Schwarz' },
  milestone: {
    tummy_time: 'Hebt den Kopf in Bauchlage', head_control: 'Hält den Kopf', rolls_over: 'Dreht sich um',
    sits_with_support: 'Sitzt mit Hilfe', sits_alone: 'Sitzt allein', crawling: 'Krabbelt',
    pulls_to_stand: 'Zieht sich hoch', first_steps: 'Erste Schritte', walks_alone: 'Geht allein',
    coo: 'Beginnt zu gurren', babble: 'Silbengeplapper', mama_dada: 'Sagt Mama/Papa',
    first_word: 'Erstes Wort', two_words: 'Verbindet zwei Wörter', first_smile: 'Erstes Lächeln', laughs: 'Lacht',
    stranger_anxiety: 'Fremdeln', wave_bye: 'Winkt zum Abschied', parallel_play: 'Parallelspiel',
    object_permanence: 'Objektpermanenz', points: 'Zeigt mit dem Finger', stacks_blocks: 'Stapelt Klötze',
    tracks_visually: 'Folgt mit dem Blick', responds_to_sound: 'Reagiert auf Geräusche', first_solid_food: 'Beginnt Beikost',
    pincer_grasp: 'Pinzettengriff', first_tooth: 'Erster Zahn',
    sleeps_through_night: 'Schläft durch', self_feeds: 'Isst selbst',
  },
  fetal_size: {
    4: 'Mohnsamen', 5: 'Sesam', 6: 'Linse', 7: 'Blaubeere', 8: 'Bohne', 9: 'Kirsche',
    10: 'Erdbeere', 11: 'Feige', 12: 'Limette', 13: 'Zitrone', 14: 'Pfirsich', 15: 'Apfel',
    16: 'Avocado', 17: 'Birne', 18: 'Paprika', 19: 'Mango', 20: 'Banane', 21: 'Karotte',
    22: 'Papaya', 23: 'Grapefruit', 24: 'Mais', 25: 'Blumenkohl', 26: 'Salat',
    27: 'Brokkoli', 28: 'Aubergine', 29: 'Butternuss', 30: 'Kohl', 31: 'Kokosnuss',
    32: 'Kürbis', 33: 'Ananas', 34: 'Melone', 35: 'Honigmelone', 36: 'Römersalat',
    37: 'Mangold', 38: 'Lauch', 39: 'Wassermelone', 40: 'kleiner Kürbis',
  },
  vaccine_name: {
    bcg: 'BCG', hep_b: 'Hep B', dtap: 'DTaP', ipv: 'IPV', hib: 'Hib', pcv: 'PCV',
    rota: 'Rota', mmr: 'MMR', var: 'Windpocken', hepa: 'Hep A', je: 'JE', flu: 'Grippe',
  },
  vaccine_disease: {
    bcg: 'Tuberkulose', hep_b: 'Hepatitis B', dtap: 'Diphtherie/Tetanus/Keuchhusten', ipv: 'Polio',
    hib: 'Hib', pcv: 'Pneumokokken', rota: 'Rotavirus', mmr: 'Masern/Mumps/Röteln',
    var: 'Windpocken', hepa: 'Hepatitis A', je: 'Japanische Enzephalitis', flu: 'Influenza',
  },
  vaccine_dose: '{n}. Dosis',
};

const it: BabyGrowthUi = {
  ...en,
  nav_home: 'Home', nav_growth: 'Crescita', nav_health: 'Salute', nav_album: 'Album',
  stats_last_7_days: 'Ultimi 7 giorni', stats_count: '{n} volte', months_unit: 'mesi',
  hours_unit: 'h', minutes_unit: 'min', prenatal_symptom_placeholder: 'es. nausea, gonfiore',
  checkup_months: '{n} mesi', checkup_add: 'Aggiungi', checkup_edit: 'Modifica',
  checkup_empty: 'Nessuna visita registrata.', checkup_empty_hint: 'Aggiungi un record dopo la visita.',
  checkup_delete_confirm: 'Eliminare questo record di visita?',
  checkup_edit_title: 'Modifica visita', checkup_add_title: 'Aggiungi visita',
  checkup_normal: 'Normale', checkup_abnormal: 'Anomalo',
  checkup_dev_notes: 'Sviluppo', checkup_doctor_notes: 'Note del medico',
  checkup_dev_prefix: 'Sviluppo', checkup_doctor_prefix: 'Note del medico',
  checkup_saving: 'Salvataggio...', collapse: 'Chiudi', show_notes: 'Mostra note',
  vaccine_overdue: 'In ritardo', vaccine_upcoming: 'In programma', vaccine_done_section: 'Fatte',
  reminder_vaccine_due: 'Vaccino previsto', reminder_generic: 'Promemoria',
  reminder_go: 'Apri', reminder_dismiss: 'Chiudi promemoria',
  ai_key_manage: 'Gestisci chiave', ai_ask: 'Chiedi',
  ai_need_key_title: 'Serve una chiave API per la guida genitoriale',
  ai_need_key_body: 'Registra una chiave GPT, Claude, Gemini o compatibile OpenAI per guida, bozze di diario e previsioni.',
  ai_need_key_privacy: 'La chiave resta solo nel localStorage di questo dispositivo.',
  ai_register_key: 'Registra la chiave API nelle impostazioni account',
  ai_key_required_error: 'Serve una chiave API. Registrala nelle impostazioni.',
  ai_no_response: 'Impossibile ottenere una risposta dall’IA.',
  timer_pause: 'Pausa', timer_resume: 'Riprendi', timer_start: 'Avvia', timer_reset: 'Reimposta',
  allergy_check: 'Seleziona', solid_placeholder: 'es. zucca, pollo, riso',
  allergy_placeholder: 'es. orticaria, eruzione, vomito', med_placeholder: 'es. paracetamolo',
  frame_heart: 'Cuore spigoloso', frame_heart_soft: 'Cuore morbido',
  symptom: { 열: 'Febbre', 구토: 'Vomito', 설사: 'Diarrea', 발진: 'Eruzione', 기침: 'Tosse', 콧물: 'Naso che cola', 보챔: 'Irrequietezza' },
  diaper_color: { yellow: 'Giallo', green: 'Verde', brown: 'Marrone', red: 'Rosso', white: 'Bianco', black: 'Nero' },
  milestone: {
    tummy_time: 'Solleva la testa a pancia in giù', head_control: 'Tiene la testa', rolls_over: 'Si gira',
    sits_with_support: 'Sta seduto con aiuto', sits_alone: 'Sta seduto da solo', crawling: 'Gattona',
    pulls_to_stand: 'Si alza aggrappandosi', first_steps: 'Primi passi', walks_alone: 'Cammina da solo',
    coo: 'Inizia a fare versi', babble: 'Lallazione', mama_dada: 'Dice mamma/papà',
    first_word: 'Prima parola', two_words: 'Unisce due parole', first_smile: 'Primo sorriso', laughs: 'Ride',
    stranger_anxiety: 'Paura degli estranei', wave_bye: 'Saluta con la mano', parallel_play: 'Gioco parallelo',
    object_permanence: 'Permanenza dell’oggetto', points: 'Indica', stacks_blocks: 'Impila cubi',
    tracks_visually: 'Segue con lo sguardo', responds_to_sound: 'Risponde ai suoni', first_solid_food: 'Inizia i solidi',
    pincer_grasp: 'Presa a pinza', first_tooth: 'Primo dentino',
    sleeps_through_night: 'Dorme tutta la notte', self_feeds: 'Mangia da solo',
  },
  fetal_size: {
    4: 'seme di papavero', 5: 'sesamo', 6: 'lenticchia', 7: 'mirtillo', 8: 'fagiolo', 9: 'ciliegia',
    10: 'fragola', 11: 'fico', 12: 'lime', 13: 'limone', 14: 'pesca', 15: 'mela',
    16: 'avocado', 17: 'pera', 18: 'peperone', 19: 'mango', 20: 'banana', 21: 'carota',
    22: 'papaia', 23: 'pompelmo', 24: 'mais', 25: 'cavolfiore', 26: 'lattuga',
    27: 'broccoli', 28: 'melanzana', 29: 'zucca', 30: 'cavolo', 31: 'cocco',
    32: 'zucca', 33: 'ananas', 34: 'melone', 35: 'melone verde', 36: 'lattuga romana',
    37: 'bietola', 38: 'porro', 39: 'anguria', 40: 'piccola zucca',
  },
  vaccine_name: {
    bcg: 'BCG', hep_b: 'Epatite B', dtap: 'DTaP', ipv: 'IPV', hib: 'Hib', pcv: 'PCV',
    rota: 'Rotavirus', mmr: 'MPR', var: 'Varicella', hepa: 'Epatite A', je: 'EG', flu: 'Influenza',
  },
  vaccine_disease: {
    bcg: 'Tubercolosi', hep_b: 'Epatite B', dtap: 'Difterite/Tetano/Pertosse', ipv: 'Polio',
    hib: 'Hib', pcv: 'Pneumococco', rota: 'Rotavirus', mmr: 'Morbillo/Parotite/Rosolia',
    var: 'Varicella', hepa: 'Epatite A', je: 'Encefalite giapponese', flu: 'Influenza',
  },
  vaccine_dose: 'dose {n}',
};

const pt: BabyGrowthUi = {
  ...en,
  nav_home: 'Início', nav_growth: 'Crescimento', nav_health: 'Saúde', nav_album: 'Álbum',
  stats_last_7_days: 'Últimos 7 dias', stats_count: '{n} vezes', months_unit: 'meses',
  hours_unit: 'h', minutes_unit: 'min', prenatal_symptom_placeholder: 'ex. náusea, inchaço',
  checkup_months: '{n} meses', checkup_add: 'Adicionar', checkup_edit: 'Editar',
  checkup_empty: 'Ainda não há consultas.', checkup_empty_hint: 'Adicione um registro após a consulta.',
  checkup_delete_confirm: 'Excluir este registro de consulta?',
  checkup_edit_title: 'Editar consulta', checkup_add_title: 'Adicionar consulta',
  checkup_normal: 'Normal', checkup_abnormal: 'Alterado',
  checkup_dev_notes: 'Desenvolvimento', checkup_doctor_notes: 'Observações do médico',
  checkup_dev_prefix: 'Desenvolvimento', checkup_doctor_prefix: 'Observações do médico',
  checkup_saving: 'Salvando...', collapse: 'Recolher', show_notes: 'Ver notas',
  vaccine_overdue: 'Atrasadas', vaccine_upcoming: 'Próximas', vaccine_done_section: 'Concluídas',
  reminder_vaccine_due: 'Vacina prevista', reminder_generic: 'Lembrete',
  reminder_go: 'Abrir', reminder_dismiss: 'Fechar lembrete',
  ai_key_manage: 'Gerenciar chave', ai_ask: 'Perguntar',
  ai_need_key_title: 'É necessária uma chave de API para o guia parental',
  ai_need_key_body: 'Cadastre uma chave GPT, Claude, Gemini ou compatível com OpenAI para orientações, rascunhos e previsões.',
  ai_need_key_privacy: 'A chave fica apenas no localStorage deste dispositivo.',
  ai_register_key: 'Cadastrar chave de API nas configurações da conta',
  ai_key_required_error: 'É necessária uma chave de API. Cadastre-a nas configurações.',
  ai_no_response: 'Não foi possível obter resposta da IA.',
  timer_pause: 'Pausar', timer_resume: 'Retomar', timer_start: 'Iniciar', timer_reset: 'Redefinir',
  allergy_check: 'Marcar', solid_placeholder: 'ex. abóbora, frango, arroz',
  allergy_placeholder: 'ex. urticária, erupção, vômito', med_placeholder: 'ex. paracetamol',
  frame_heart: 'Coração angular', frame_heart_soft: 'Coração suave',
  symptom: { 열: 'Febre', 구토: 'Vômito', 설사: 'Diarreia', 발진: 'Erupção', 기침: 'Tosse', 콧물: 'Coriza', 보챔: 'Irritação' },
  diaper_color: { yellow: 'Amarelo', green: 'Verde', brown: 'Marrom', red: 'Vermelho', white: 'Branco', black: 'Preto' },
  milestone: {
    tummy_time: 'Levanta a cabeça de bruços', head_control: 'Sustenta a cabeça', rolls_over: 'Rola',
    sits_with_support: 'Senta com apoio', sits_alone: 'Senta sozinho', crawling: 'Engatinha',
    pulls_to_stand: 'Fica em pé com apoio', first_steps: 'Primeiros passos', walks_alone: 'Anda sozinho',
    coo: 'Começa a balbuciar', babble: 'Balbucia sílabas', mama_dada: 'Diz mamãe/papai',
    first_word: 'Primeira palavra', two_words: 'Junta duas palavras', first_smile: 'Primeiro sorriso', laughs: 'Ri',
    stranger_anxiety: 'Estranheza', wave_bye: 'Acena tchau', parallel_play: 'Brincadeira paralela',
    object_permanence: 'Permanência do objeto', points: 'Aponta', stacks_blocks: 'Empilha blocos',
    tracks_visually: 'Acompanha com o olhar', responds_to_sound: 'Reage ao som', first_solid_food: 'Começa sólidos',
    pincer_grasp: 'Pinça', first_tooth: 'Primeiro dente',
    sleeps_through_night: 'Dorme a noite toda', self_feeds: 'Come sozinho',
  },
  fetal_size: {
    4: 'semente de papoula', 5: 'gergelim', 6: 'lentilha', 7: 'mirtilo', 8: 'feijão', 9: 'cereja',
    10: 'morango', 11: 'figo', 12: 'limão-taiti', 13: 'limão', 14: 'pêssego', 15: 'maçã',
    16: 'abacate', 17: 'pera', 18: 'pimentão', 19: 'manga', 20: 'banana', 21: 'cenoura',
    22: 'mamão', 23: 'toranja', 24: 'milho', 25: 'couve-flor', 26: 'alface',
    27: 'brócolis', 28: 'berinjela', 29: 'abóbora', 30: 'repolho', 31: 'coco',
    32: 'abóbora', 33: 'abacaxi', 34: 'melão', 35: 'melão doce', 36: 'alface romana',
    37: 'acelga', 38: 'alho-poró', 39: 'melancia', 40: 'abóbora pequena',
  },
  vaccine_name: {
    bcg: 'BCG', hep_b: 'Hep B', dtap: 'DTP', ipv: 'VIP', hib: 'Hib', pcv: 'PCV',
    rota: 'Rotavírus', mmr: 'SCR', var: 'Varicela', hepa: 'Hep A', je: 'EJ', flu: 'Gripe',
  },
  vaccine_disease: {
    bcg: 'Tuberculose', hep_b: 'Hepatite B', dtap: 'Difteria/Tétano/Coqueluche', ipv: 'Pólio',
    hib: 'Hib', pcv: 'Pneumococo', rota: 'Rotavírus', mmr: 'Sarampo/Caxumba/Rubéola',
    var: 'Varicela', hepa: 'Hepatite A', je: 'Encefalite japonesa', flu: 'Gripe',
  },
  vaccine_dose: 'dose {n}',
};

const UI: Record<LangCode, BabyGrowthUi> = {
  ko, en, ja, 'zh-CN': zhCN, 'zh-TW': zhTW, es, fr, de, it, pt,
};

export function getBabyGrowthUi(lang: LangCode): BabyGrowthUi {
  return UI[lang] ?? UI.ko;
}

export function localizeFetalSizeLabel(label: string | null | undefined, lang: LangCode): string | null {
  if (!label) return null;
  const uiPack = getBabyGrowthUi(lang);
  const week = Object.entries(FETAL_KO).find(([, name]) => name === label)?.[0];
  if (!week) return label;
  return uiPack.fetal_size[Number(week)] ?? label;
}

export function localizeFetalSizeForWeek(weeks: number, lang: LangCode): string {
  const w = Math.max(4, Math.min(40, Math.round(weeks)));
  return getBabyGrowthUi(lang).fetal_size[w] ?? getBabyGrowthUi(lang).fetal_size[40];
}

function vaccineBase(key: string): { base: string; dose: string | null } {
  const m = /^([a-z]+)(?:_(\d+))?$/.exec(key);
  if (!m) return { base: key, dose: null };
  return { base: m[1], dose: m[2] ?? null };
}

export function localizeVaccineLabel(vaccineKey: string, fallback: string, lang: LangCode): string {
  const uiPack = getBabyGrowthUi(lang);
  const { base, dose } = vaccineBase(vaccineKey);
  const name = uiPack.vaccine_name[base];
  if (!name) return fallback;
  if (!dose) return name;
  return `${name} ${uiPack.vaccine_dose.replace('{n}', dose)}`;
}

export function localizeVaccineDisease(vaccineKey: string, fallback: string, lang: LangCode): string {
  const { base } = vaccineBase(vaccineKey);
  return getBabyGrowthUi(lang).vaccine_disease[base] ?? fallback;
}
