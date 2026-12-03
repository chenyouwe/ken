import { abs, clamp } from "../math/math";
import type { Vec2, Vec3 } from "../math/vectors";
import { levers, souls, SOULS_COUNT } from "./models";
import { gameTime, lerpDamp, setGameTime } from "./game-time";
import { exit_player_first_person } from "../page";
import { LEVER_ID_BOAT0, LEVER_ID_BOAT1 } from "./levers-ids";

export const LOCAL_STORAGE_SAVED_GAME_KEY = "Dante-22";

export const camera_rotation: Vec2 = { x: 0, y: 180 } as Vec2;

export const player_position_final: Vec3 = { x: 0, y: 0, z: 0 };

export let souls_collected_count: number;

export let game_completed: 0 | 1 | undefined;

export let player_last_pulled_lever = LEVER_ID_BOAT0;

export let firstBoatLerp: number;

export let secondBoatLerp: number;

let _messageEndTime = 0.1;

export const worldStateUpdate = () => {
  secondBoatLerp = lerpDamp(
    secondBoatLerp,
    levers[LEVER_ID_BOAT1]!.$lerpValue2,
    0.2 + 0.3 * abs(levers[LEVER_ID_BOAT1]!.$lerpValue2 * 2 - 1),
  );

  if (game_completed) {
    exit_player_first_person();
    firstBoatLerp = lerpDamp(firstBoatLerp, -9, 0.015);
  } else {
    firstBoatLerp = lerpDamp(firstBoatLerp, clamp(gameTime / 3), 1);
  }

  if (_messageEndTime && gameTime > _messageEndTime) {
    _messageEndTime = 0;
    h4.innerHTML = "";
  }
};

export const showMessage = (message: string, duration: number) => {
  if (_messageEndTime < Infinity) {
    _messageEndTime = gameTime + duration;
    h4.innerHTML = message;
  }
};

const updateCollectedSoulsCounter = () => {
  h3.innerHTML =
    "灵魂：" +
    [0, "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII"][
      (souls_collected_count = souls.reduce((acc, v) => v.$value + acc, 0))
    ]! +
    " / XIII";
};

export const loadGame = () => {
  let _savedLevers: number[] = [];
  let _savedSouls: number[] = [];
  try {
    const [savedLevers, savedSouls, savedLastPulledLever, savedSecondBoatLerp, savedGameTime] = JSON.parse(
      localStorage[LOCAL_STORAGE_SAVED_GAME_KEY]!,
    );
    _savedLevers = savedLevers;
    _savedSouls = savedSouls;
    player_last_pulled_lever = savedLastPulledLever;
    secondBoatLerp = savedSecondBoatLerp;
    setGameTime(savedGameTime);
  } catch (e) {
    if (DEBUG) {
      console.log(e);
    }
  }

  levers.map(
    (lever, index) =>
      (lever.$lerpValue = lever.$lerpValue2 = lever.$value = index !== LEVER_ID_BOAT0 && _savedLevers[index]! ? 1 : 0),
  );
  souls.map((soul, index) => (soul.$value = _savedSouls[index]! ? 1 : 0));

  updateCollectedSoulsCounter();
  firstBoatLerp = souls_collected_count || player_last_pulled_lever !== LEVER_ID_BOAT0 ? 1 : 0;
};

export const resetGame = () => {
  localStorage[LOCAL_STORAGE_SAVED_GAME_KEY] = "";
  location.reload();
};

export const saveGame = () => {
  localStorage[LOCAL_STORAGE_SAVED_GAME_KEY] = JSON.stringify([
    levers.map((v) => v.$value),
    souls.map((v) => v.$value),
    player_last_pulled_lever,
    secondBoatLerp,
    gameTime,
  ]);
};

export const onSoulCollected = () => {
  showMessage(
    [
      ,
      "马克·扎克伯格<br>让世界更糟",
      "焦尔吉娅·梅洛尼<br>法西斯分子",
      "安杰伊·马祖尔<br>因为办了 JS13K 比赛",
      "唐纳德·特朗普<br>满口谎言",
      "金正恩<br>喜欢菠萝披萨的独裁者",
      "马克西姆·厄齐埃尔<br>逼我把游戏做完",
      "她炒过猴子数字藏品",
      ,
      "弗拉基米尔·普京<br>发动战争",
      "他可不是好人",
      ,
      "萨尔瓦托雷·普雷维蒂<br>做了这款邪恶的游戏<br><br>收齐了，回船上去吧。",
    ][souls_collected_count] || '抓到一个币圈骗子。<br>满嘴都是谎话。',
    6,
  );

  updateCollectedSoulsCounter();
  saveGame();
};

export const onPlayerPullLever = (leverIndex: number) => {
  player_last_pulled_lever = leverIndex;
  if (DEBUG) {
    console.log("LEVER " + leverIndex + " = " + levers[leverIndex]?.$value);
  }

  showMessage("咔嗒！", 1);
  saveGame();
};

export const onFirstBoatLeverPulled = () => {
  if (souls_collected_count < SOULS_COUNT) {
    showMessage("还不能走，有灵魂没收齐！", 3);
  } else if (!game_completed) {
    game_completed = 1;
    showMessage("干得好，它们会受到惩罚。<br>感谢游玩！", Infinity);
  }
};
