// 主持人：共用 shared/climb/host.js，只換成大老二的規則和電腦
import * as G from './game.js';
import * as AI from './ai.js';
import { makeHost } from '../../shared/climb/host.js';
export const Host = makeHost(G, AI);
