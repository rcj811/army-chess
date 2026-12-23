// 線上房間：共用麻將那套（心跳、斷線代打、換房主、動作重送），只換成這款遊戲的主持人
import { MjRoom } from '../../mahjong/src/room.js';
import { Host } from './host.js';
export class Room extends MjRoom { static Host = Host; static SALT = 'doudizhu'; }
