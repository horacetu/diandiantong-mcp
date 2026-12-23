import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** 与店店通 Skill 共用的本机目录：在 Skill 里连接过账号，这里不用再连。 */
export const HOME = join(homedir(), '.local', 'share', 'diandiantong');

export function read(home, name) {
  try {
    const data = JSON.parse(readFileSync(join(home, name), 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

/** 只有本人可读写；先写临时文件再替换，中途断开不会留下半份。 */
export function save(home, name, data) {
  const temp = join(home, `${name}.${process.pid}`);
  mkdirSync(home, { recursive: true, mode: 0o700 });
  writeFileSync(temp, JSON.stringify(data), { mode: 0o600 });
  renameSync(temp, join(home, name));
}

export const forget = (home, name) => rmSync(join(home, name), { force: true });

/** 本机随机编号，只用来计算免登录次数，不含个人或设备信息。 */
export function deviceId(home) {
  const saved = String(read(home, 'device.json').id || '');
  if (/^[0-9a-f]{32}$/.test(saved)) return saved;
  const id = randomBytes(16).toString('hex');
  save(home, 'device.json', { id });
  return id;
}
