/* 슬래시 명령어를 디스코드 서버에 올린다. 명령어를 바꿨을 때만 다시 실행: npm run register */
import { REST, Routes } from 'discord.js';
import { commands } from './commands.js';

process.loadEnvFile?.('.env');
const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) { console.error('.env 에 DISCORD_TOKEN, CLIENT_ID, GUILD_ID 를 넣어 주세요.'); process.exit(1); }

await new REST().setToken(DISCORD_TOKEN).put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
console.log('명령어 ' + commands.length + '개를 올렸어요.');
