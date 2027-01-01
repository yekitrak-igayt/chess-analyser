// Inspect standard-chess PGN before sending it or opening the returned board.
function inspectPgn(text) {
  if (typeof text !== "string" || text.length > 200000 || !/^\s*\[Event\s+"/m.test(text)) {
    throw new Error("Expected a PGN with game headers and moves, not a FEN position.");
  }
  const fen = text.match(/^\s*\[FEN\s+"([^"]+)"\]/m);
  const initial = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -";
  if (fen && !fen[1].startsWith(initial + " ")) {
    throw new Error("This export starts from a custom position. Export the full standard game in Share → PGN.");
  }
  if (!/^\s*\[Result\s+"(?:1-0|0-1|1\/2-1\/2)"\]/m.test(text)) {
    throw new Error("This PGN does not indicate a finished game.");
  }
  let moves = text.replace(/^\s*\[[^\r\n]*\]\s*$/gm, " ")
    .replace(/\{[^}]*\}/g, " ").replace(/;[^\r\n]*/g, " ");
  // Remove variations, including nested ones.
  while (/\([^()]*\)/.test(moves)) moves = moves.replace(/\([^()]*\)/g, " ");
  moves = moves.replace(/\b\d+\.(?:\.\.)?/g, " ").replace(/\$\d+/g, " ");
  const san = moves.split(/\s+/).map(s => s.replace(/0/g, "O").replace(/[!?]+$/g, ""))
    .filter(s => /^(?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)[+#]?$/.test(s));
  if (!san.length) throw new Error("The export contains no moves. Open Share → PGN and copy the full game.");
  return san;
}
