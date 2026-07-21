import { Game } from "../Game";
import { CharacterState, Guess, GuessedCharacter } from "../Guess";
import { Renderer } from "../Renderer";

class MockRenderer implements Renderer {
  log: string[] = [];
  private queue: string[];

  constructor(guesses: string[]) {
    this.queue = [...guesses];
  }

  reset() { this.log.push("reset"); }
  renderBoard(guesses: Guess[]) { this.log.push(`board:${guesses.length}`); }
  async promptForGuess(n: number): Promise<string> { return this.queue.shift()!; }
  renderError(n: number, guess: string) { this.log.push(`error:${guess}`); }
  renderWon() { this.log.push("won"); }
  renderLost(answer: string) { this.log.push(`lost:${answer}`); }
}

const WORDS = ["crane", "slate", "audio", "hello", "world", "llama", "floss"];

function makeGame(answer: string, guesses: string[], words = WORDS) {
  const r = new MockRenderer(guesses);
  return { game: new Game(r, answer, words), renderer: r };
}

describe("Game", () => {
  describe("win/lose flow", () => {
    it("calls renderWon when the correct word is guessed", async () => {
      const { game, renderer } = makeGame("hello", ["crane", "hello"]);
      await game.start();
      expect(renderer.log).toContain("won");
    });

    it("calls renderLost after 6 failed guesses", async () => {
      const { game, renderer } = makeGame("xxxxx", ["crane", "slate", "audio", "hello", "world", "llama"], [...WORDS, "xxxxx"]);
      await game.start();
      expect(renderer.log).toContain("lost:xxxxx");
    });

    it("stops accepting guesses after a win", async () => {
      const { game, renderer } = makeGame("crane", ["crane"]);
      await game.start();
      const boardCount = renderer.log.filter(l => l.startsWith("board:")).length;
      expect(boardCount).toBe(1);
    });
  });

  describe("board rendering", () => {
    it("accumulates guesses on the board each turn", async () => {
      const { game, renderer } = makeGame("hello", ["crane", "slate", "hello"]);
      await game.start();
      const boards = renderer.log.filter(l => l.startsWith("board:"));
      expect(boards).toEqual(["board:1", "board:2", "board:3"]);
    });

    it("resets before each board render", async () => {
      const { game, renderer } = makeGame("hello", ["crane", "hello"]);
      await game.start();
      expect(renderer.log[0]).toBe("reset");
    });
  });

  describe("input validation", () => {
    it("rejects words not in the word list and re-prompts the same attempt", async () => {
      const { game, renderer } = makeGame("hello", ["zzzzz", "hello"]);
      await game.start();
      expect(renderer.log).toContain("error:zzzzz");
      expect(renderer.log).toContain("won");
    });

    it("does not count invalid guesses toward the 6-attempt limit", async () => {
      const { game, renderer } = makeGame("crane", ["zzzzz", "qqqqq", "crane"]);
      await game.start();
      const boards = renderer.log.filter(l => l.startsWith("board:"));
      expect(boards).toEqual(["board:1"]);
    });
  });

  describe("letter scoring", () => {
    it("marks exact matches as CORRECT", async () => {
      let captured: Guess[] = [];
      const r: Renderer = {
        reset: () => {},
        renderBoard: (g) => { captured = g; },
        promptForGuess: async () => "hello",
        renderError: () => {},
        renderWon: () => {},
        renderLost: () => {},
      };
      await new Game(r, "hello", WORDS).start();
      expect(captured[0].every(c => c.state === CharacterState.CORRECT)).toBe(true);
    });

    it("marks letters in wrong position as PRESENT", async () => {
      let captured: Guess[] = [];
      const r: Renderer = {
        reset: () => {},
        renderBoard: (g) => { captured = g; },
        promptForGuess: async (n) => n === 1 ? "eabcd" : "abcde",
        renderError: () => {},
        renderWon: () => {},
        renderLost: () => {},
      };
      await new Game(r, "abcde", ["eabcd", "abcde"]).start();
      expect(captured[0].every(c => c.state === CharacterState.PRESENT)).toBe(true);
    });

    it("marks letters not in word as INCORRECT", async () => {
      let captured: Guess[] = [];
      const r: Renderer = {
        reset: () => {},
        renderBoard: (g) => { captured = g; },
        promptForGuess: async (n) => n === 1 ? "crane" : "hello",
        renderError: () => {},
        renderWon: () => {},
        renderLost: () => {},
      };
      await new Game(r, "hello", WORDS).start();
      const states = captured[0].map(c => c.state);
      expect(states[0]).toBe(CharacterState.INCORRECT);
      expect(states[1]).toBe(CharacterState.INCORRECT);
      expect(states[2]).toBe(CharacterState.INCORRECT);
      expect(states[3]).toBe(CharacterState.INCORRECT);
      expect(states[4]).toBe(CharacterState.PRESENT);
    });

    it("handles duplicate letters correctly — only marks as many PRESENT as exist in answer", async () => {
      let captured: Guess[] = [];
      const r: Renderer = {
        reset: () => {},
        renderBoard: (g) => { captured = g; },
        promptForGuess: async (n) => n === 1 ? "llama" : "hello",
        renderError: () => {},
        renderWon: () => {},
        renderLost: () => {},
      };
      await new Game(r, "hello", WORDS).start();
      const lStates = captured[0].filter(c => c.character === "l").map(c => c.state);
      expect(lStates).toEqual([CharacterState.PRESENT, CharacterState.PRESENT]);
      expect(captured[0][2].state).toBe(CharacterState.INCORRECT);
    });

    it("prefers CORRECT over PRESENT for duplicate letters", async () => {
      let captured: Guess[] = [];
      const r: Renderer = {
        reset: () => {},
        renderBoard: (g) => { captured = g; },
        promptForGuess: async (n) => n === 1 ? "llell" : "spell",
        renderError: () => {},
        renderWon: () => {},
        renderLost: () => {},
      };
      await new Game(r, "spell", ["llell", "spell"]).start();
      const lStates = captured[0].filter(c => c.character === "l").map(c => c.state);
      expect(lStates[0]).toBe(CharacterState.INCORRECT);
      expect(lStates[1]).toBe(CharacterState.INCORRECT);
      expect(lStates[2]).toBe(CharacterState.CORRECT);
    });
  });
});
