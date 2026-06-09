declare module 'parse-diff' {
  interface Chunk {
    content: string;
    changes: Array<{ type: string; content: string; }>;
    oldStart: number;
    oldEnd: number;
    newStart: number;
    newEnd: number;
  }

  interface FileChange {
    from?: string;
    to?: string;
    new?: boolean;
    deleted?: boolean;
    rename?: boolean;
    additions: number;
    deletions: number;
    chunks: Chunk[];
  }

  function parseDiff(diff: string): FileChange[];
  export default parseDiff;
}
