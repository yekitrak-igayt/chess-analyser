# Privacy information for Chess Analyser

The extension detects PGN fields in Chess.com’s Share dialog and reads the selected game’s PGN for import when you click the review button. The PGN may include player usernames, game moves, dates, ratings, and game metadata. It sends the PGN to Lichess to create a public imported game.

If you choose to provide a Lichess API token, the extension stores it in the browser’s extension storage and sends it to Lichess with the import request. The token is optional and is used to request computer analysis. Avoid sharing your token.

The extension stores a hash of imported PGNs and their Lichess links locally to avoid repeat imports. It does not include its own analytics or tracking service. Lichess and Chess.com have their own privacy policies.

Before publishing, add your developer contact information and link the hosted policy in each store listing.
