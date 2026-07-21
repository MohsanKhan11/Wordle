import { Renderer } from "./Renderer"
import { CharacterState, Guess, GuessedCharacter } from "./Guess"

export class Game {
  constructor(
    private readonly renderer: Renderer,
    private readonly answer: string,
    private readonly words: string[],
  ) {}

  async start(): Promise<void> {
    const MAX_GUESSES = 6;
    const guesses: Guess[] = [];

    for (let attempt = 1; attempt <= MAX_GUESSES; attempt++) {
      const input = await this.getValidGuess(attempt);
      const guess = this.scoreGuess(input);
      guesses.push(guess);
      this.renderer.reset();
      this.renderer.renderBoard(guesses);

      if (input === this.answer) {
        this.renderer.renderWon();
        return;
      }
    }

    this.renderer.renderLost(this.answer);
  }

  private async getValidGuess(attempt: number): Promise<string> {
    while (true) {
      const input = await this.renderer.promptForGuess(attempt);
      if (this.words.includes(input)) {
        return input;
      }
      this.renderer.renderError(attempt, input);
    }
  }

  private scoreGuess(guess: string): Guess {
    const answerChars = this.answer.split("");
    const result: GuessedCharacter[] = guess.split("").map((char, i) => ({
      character: char,
      state: char === answerChars[i] ? CharacterState.CORRECT : CharacterState.INCORRECT,
    }));

    const remaining = answerChars.map((char, i) =>
      result[i].state === CharacterState.CORRECT ? null : char
    );

    result.forEach((guessedChar, i) => {
      if (guessedChar.state === CharacterState.INCORRECT) {
        const j = remaining.indexOf(guessedChar.character);
        if (j !== -1) {
          guessedChar.state = CharacterState.PRESENT;
          remaining[j] = null;
        }
      }
    });

    return result as Guess;
  }
}
