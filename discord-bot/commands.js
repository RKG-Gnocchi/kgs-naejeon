import { SlashCommandBuilder } from 'discord.js';

const lineChoices = ['탑', '정글', '미드', '원딜', '서폿', '전라인'].map(x => ({ name: x, value: x }));

export const commands = [
  new SlashCommandBuilder().setName('연결').setDescription('내 디스코드를 기사단원 명단의 내 이름과 묶어요(처음 한 번)')
    .addStringOption(o => o.setName('이름').setDescription('기사단원 명단의 이름').setRequired(true).setAutocomplete(true))
    .addStringOption(o => o.setName('태그').setDescription('라이엇 ID의 # 뒤 태그(본인 확인용)').setRequired(true)),

  new SlashCommandBuilder().setName('내전신청').setDescription('다음 내전에 신청해요')
    .addStringOption(o => o.setName('주라인').setDescription('주 라인(칼바람이면 아무거나)').setRequired(true).addChoices(...lineChoices))
    .addStringOption(o => o.setName('부라인').setDescription('예: 미드,서폿'))
    .addStringOption(o => o.setName('시간').setDescription('예: 21 또는 9시,10시 (비우면 상관없음)'))
    .addStringOption(o => o.setName('게임').setDescription('기본: 소환사의 협곡')
      .addChoices({ name: '소환사의 협곡', value: 'sr' }, { name: '칼바람', value: 'aram' }, { name: '외전', value: 'ext' }))
    .addStringOption(o => o.setName('방식').setDescription('희망 경기 방식')
      .addChoices({ name: '단판', value: '1' }, { name: '3판 2선승', value: '3' }, { name: '5판 3선승', value: '5' }, { name: '상관없음', value: 'any' }))
    .addStringOption(o => o.setName('피어리스').setDescription('3판·5판일 때')
      .addChoices({ name: '피어리스', value: 'y' }, { name: '일반', value: 'n' }, { name: '상관없음', value: 'any' }))
    .addBooleanOption(o => o.setName('라인고정').setDescription('주·부 라인에만 배치'))
    .addBooleanOption(o => o.setName('팀장뽑기').setDescription('팀 짜는 방식으로 팀장 팀뽑기를 원함'))
    .addStringOption(o => o.setName('메모').setDescription('80자까지').setMaxLength(80)),

  new SlashCommandBuilder().setName('내전취소').setDescription('내 내전 신청을 취소해요'),
  new SlashCommandBuilder().setName('신청현황').setDescription('지금 모집 중인 내전의 신청자 목록'),
  new SlashCommandBuilder().setName('내전팀').setDescription('짜인 내전 팀을 보여 줘요'),

  new SlashCommandBuilder().setName('칭호').setDescription('내 칭호 목록과 지금 단 대표 칭호'),
  new SlashCommandBuilder().setName('칭호달기').setDescription('대표 칭호를 바꿔요(운영진 화면에서 확인되면 반영)')
    .addStringOption(o => o.setName('칭호').setDescription('달 칭호(“내리기”를 고르면 대표 칭호를 내려요)').setRequired(true).setAutocomplete(true))
].map(c => c.toJSON());
