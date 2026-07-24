const messages = [
  {
    id: 'showcase-01',
    who: 'sys',
    text: '作品集公开页面使用占位对话展示界面；仓库内的 prompts.public.mjs 是正式公开提示词，真实模型运行方式见本地说明。',
    kind: 'system',
    time: '',
  },
  {
    id: 'showcase-02',
    who: 'player',
    text: '诸位师兄，今日的宗门委托都看过了吗？',
    kind: 'speech',
    time: '09:41',
  },
  {
    id: 'showcase-03',
    who: 'shixiong',
    text: '看过了。西峰采药一事，我与你同去。',
    kind: 'speech',
    time: '09:42',
  },
  {
    id: 'showcase-04',
    who: 'shijie',
    text: '路线我已标在玉简上，避开北坡的禁制即可。',
    kind: 'speech',
    time: '09:42',
  },
  {
    id: 'showcase-05',
    who: 'player',
    text: '好，我先去库房领绳索和照明符。',
    kind: 'speech',
    time: '09:43',
  },
  {
    id: 'showcase-06',
    who: 'shizun',
    text: '药篓也带上。日落前回来，莫在山中逗留。',
    kind: 'speech',
    time: '09:44',
  },
];

const events = [
  Object.freeze({
    id: 'event-01',
    title: '云渊幻境开放',
    detail: '本月初七开启，展示公告与群资料联动。',
  }),
  Object.freeze({
    id: 'event-02',
    title: '西峰采药委托',
    detail: '展示固定消息、成员资料与本地搜索。',
  }),
  Object.freeze({
    id: 'event-03',
    title: '宗门月度考核',
    detail: '展示设置、记忆编辑与刷新持久化。',
  }),
];

export default Object.freeze({
  disclosure: '作品集公开页面使用占位对话展示界面；仓库内的 prompts.public.mjs 是正式公开提示词，真实模型运行方式见本地说明。',
  announcement: '宗门秘境「云渊幻境」本月初七开启，名额有限。',
  messages: Object.freeze(messages.map((message) => Object.freeze(message))),
  events: Object.freeze(events),
});
