/** What every game board gets. The room around it owns the clock, the streak and the winners. */
export interface GameBoardProps {
  /** The puzzle as the server sent it; the board knows its shape. */
  puzzle: unknown;
  /** The learner's own right answer when they come back to a solved puzzle, else null. */
  answer: unknown;
  /** True while an answer is being checked, and once the puzzle is solved. */
  locked: boolean;
  solved: boolean;
  /** Called with a finished answer. The server decides if it is right. */
  onAnswer: (answer: unknown) => void;
}
