/** Bài học: mỗi bài là một thế tập, làm theo công thức thì khối được giải. */
import { invertMove } from "../core/History";
import { CubeNxN } from "../puzzles/cube/CubeNxN";
import { ROTATIONS, rotateState } from "../puzzles/cube/rotations";

export interface Lesson {
  title: string;
  text: string;
  algorithm: string;
}

const SUNE = "R U R' U R U2 R'";

const TWO: Lesson[] = [
  { title: "Đưa góc xuống tầng 1", text: "Đặt góc cần đưa xuống ở trên-phải-trước rồi lặp bộ 4 nước này.", algorithm: "R U R' U'" },
  { title: "Lật mặt trên", text: "Công thức Sune xoay hướng ba góc tầng trên.", algorithm: SUNE },
  { title: "Đổi chỗ hai góc", text: "Đưa các góc tầng trên về đúng vị trí.", algorithm: "R U R' U' R' F R2 U' R' U' R U R' F'" },
];

const THREE: Lesson[] = [
  { title: "Dấu thập tầng 1", text: "Đưa cạnh từ tầng trên xuống đúng vị trí.", algorithm: "F2" },
  { title: "Góc tầng 1", text: "Đặt góc ở trên-phải-trước rồi đưa nó xuống.", algorithm: "R U R' U'" },
  { title: "Cạnh tầng 2", text: "Chèn cạnh từ tầng trên vào bên phải mặt trước.", algorithm: "U R U' R' U' F' U F" },
  { title: "Dấu thập tầng cuối", text: "Lật các cạnh tầng trên cho cùng màu.", algorithm: "F R U R' U' F'" },
  { title: "Lật mặt cuối", text: "Công thức Sune xoay hướng các góc tầng trên.", algorithm: SUNE },
  { title: "Vị trí góc cuối", text: "Hoán vị ba góc tầng trên.", algorithm: "U R U' L' U R' U' L" },
  { title: "Vị trí cạnh cuối", text: "Hoán vị ba cạnh tầng trên để hoàn thành.", algorithm: "R U' R U R U R U' R' U' R2" },
];

const BIG: Lesson[] = [
  { title: "Chuyển ô giữa", text: "Dùng lớp trong để đưa dải ô giữa sang mặt khác rồi trả lớp về.", algorithm: "2R U 2R'" },
  { title: "Ghép cạnh", text: "Mở lớp trong, đổi cạnh bằng các lớp ngoài, rồi đóng lớp trong lại.", algorithm: "2U' R U R' F R' F' R 2U" },
  { title: "Giai đoạn cuối", text: "Khi tâm và cạnh đã ghép, giải như 3x3. Thử công thức Sune.", algorithm: SUNE },
];

const PARITY: Lesson = {
  title: "Lỗi parity 4x4",
  text: "Sửa một cặp cạnh bị lật, tình huống không có trên 3x3.",
  algorithm: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2",
};

export function lessonsFor(size: number): Lesson[] {
  if (size === 2) return TWO;
  if (size === 3) return THREE;
  return size === 4 ? [...BIG, PARITY] : BIG;
}

export const lessonMoves = (lesson: Lesson) => lesson.algorithm.split(" ");

/** Thế tập: vàng ở trên (theo cách học phổ biến), áp công thức đảo ngược. */
export function lessonState(size: number, lesson: Lesson): number[] {
  const flip = ROTATIONS.find(
    ([x, y]) => x.join() === "1,0,0" && y.join() === "0,-1,0"
  )!;
  const cube = new CubeNxN(size);
  cube.setState(rotateState(cube.getState(), size, flip));
  cube.applySequence(lessonMoves(lesson).reverse().map(invertMove));
  return cube.getState();
}
