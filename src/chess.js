
// The Chess style: its pieces, and the board that plays famous matches while a song plays.

const PIECES = {
  pawn: 'M12 3a3.500 3.500 0 0 1 2.400 6H16v1.800h-1.800c.1 2.900.9 4.800 2.600 6.200H7.200c1.700-1.400 2.500-3.300 2.600-6.200H8V9h1.600A3.500 3.500 0 0 1 12 3zM6.500 18.200h11V21h-11z',
  rook: 'M6 3.500h2.700v2h2v-2h2.600v2h2v-2H18v4.700l-2 1.600v5l1.500 2.200h-11L8 14.800v-5L6 8.200zM5.500 18.200h13V21h-13z',
  bishop: 'M12 1.800a1.600 1.600 0 0 1 1.200 2.700c2.500 1.700 4 3.900 4 6.200 0 1.500-.8 2.700-1.900 3.500l.9 2.800H7.800l.9-2.800c-1.100-.8-1.900-2-1.900-3.500 0-2.300 1.500-4.500 4-6.200A1.600 1.600 0 0 1 12 1.800zM11.200 7.200V9H9.400v1.600h1.800v2.600h1.600v-2.600h1.800V9h-1.800V7.200zM5.500 18.200h13V21h-13z',
  knight: 'M13 2.300l.6 2.300c3.500 1 5.300 4.100 5.300 8.200 0 1.500-.2 2.800-.6 4.200H7.600c0-3 1.600-4.500 3.300-5.900.6-.5.900-1 .9-1.700-1.100.8-2.300 1.100-3.500 1.200l-1.500 1.700-2.300-1-.2-2L7 5l.5-2.200 2.100.9zM9.400 6.700a.8.8 0 1 0 1.600 0 .8.8 0 1 0-1.600 0zM5.800 18.200h13V21h-13z',
  queen: 'M5.200 8.300l3 3.200 1.100-5.700L12 10.800l2.700-5 1.100 5.700 3-3.200L17 17H7zM3 7a1.500 1.500 0 1 1 3 0 1.500 1.500 0 1 1-3 0zM7.700 4.500a1.500 1.500 0 1 1 3 0 1.500 1.500 0 1 1-3 0zM13.300 4.500a1.500 1.500 0 1 1 3 0 1.500 1.500 0 1 1-3 0zM18 7a1.500 1.500 0 1 1 3 0 1.500 1.500 0 1 1-3 0zM6 18.200h12V21H6z',
  king: 'M11.100 1.500h1.800v1.600h1.600v1.800h-1.600v3h-1.800v-3H9.500V3.100h1.600zM12 8c1-1.200 2.300-1.700 3.700-1.500 2.300.3 3.800 2 3.800 4.200 0 2.400-1.500 4-2.900 6.300H7.400c-1.400-2.300-2.900-3.900-2.900-6.300 0-2.200 1.500-3.900 3.800-4.200C9.700 6.300 11 6.800 12 8zM6 18.200h12V21H6z',
}

/** Real matches: who played, and each move as the square it starts from and the one it ends on. None has a pawn that reaches the end or takes in passing. */
const MATCHES = [
  ['Johann Schulten \u2013 Lionel Kieseritzky, Paris 1844', 'e2e4e7e5f2f4e5f4f1c4d8h4e1f1b7b5c4b5g8f6b1c3f6g4g1h3b8c6c3d5c6d4d5c7e8d8c7a8f4f3d2d3f7f6b5c4d7d5c4d5f8d6d1e1f3g2f1g2h4h3g2h3g4e3h3h4d4f3h4h5c8g4'],
  ['Adolf Anderssen \u2013 Lionel Kieseritzky, London 1851', 'e2e4e7e5f2f4e5f4f1c4d8h4e1f1b7b5c4b5g8f6g1f3h4h6d2d3f6h5f3h4h6g5h4f5c7c6g2g4h5f6h1g1c6b5h2h4g5g6h4h5g6g5d1f3f6g8c1f4g5f6b1c3f8c5c3d5f6b2f4d6c5g1e4e5b2a1f1e2b8a6f5g7e8d8f3f6g8f6d6e7'],
  ['Adolf Anderssen \u2013 Jean Dufresne, Berlin 1852', 'e2e4e7e5g1f3b8c6f1c4f8c5b2b4c5b4c2c3b4a5d2d4e5d4e1g1d4d3d1b3d8f6e4e5f6g6f1e1g8e7c1a3b7b5b3b5a8b8b5a4a5b6b1d2c8b7d2e4g6f5c4d3f5h5e4f6g7f6e5f6h8g8a1d1h5f3e1e7c6e7a4d7e8d7d3f5d7e8f5d7e8f8a3e7'],
  ['R. Schulder \u2013 Samuel Boden, London 1853', 'e2e4e7e5g1f3d7d6c2c3f7f5f1c4g8f6d2d4f5e4d4e5e4f3e5f6d8f6g2f3b8c6f3f4c8d7c1e3e8c8b1d2d8e8d1f3d7f5e1c1d6d5c4d5f6c3b2c3f8a3'],
  ['Louis Paulsen \u2013 Paul Morphy, New York 1857', 'e2e4e7e5g1f3b8c6b1c3g8f6f1b5f8c5e1g1e8g8f3e5f8e8e5c6d7c6b5c4b7b5c4e2f6e4c3e4e8e4e2f3e4e6c2c3d8d3b2b4c5b6a2a4b5a4d1a4c8d7a1a2a8e8a4a6d3f3g2f3e6g6g1h1d7h3f1d1h3g2h1g1g2f3g1f1f3g2f1g1g2h3g1h1b6f2a6f1h3f1d1f1e8e2a2a1g6h6d2d4f2e3'],
  ['Paul Morphy \u2013 Duke Karl & Count Isouard, Paris 1858', 'e2e4e7e5g1f3d7d6d2d4c8g4d4e5g4f3d1f3d6e5f1c4g8f6f3b3d8e7b1c3c7c6c1g5b7b5c3b5c6b5c4b5b8d7e1c1a8d8d1d7d8d7h1d1e7e6b5d7f6d7b3b8d7b8d1d8'],
  ['Emanuel Lasker \u2013 Johann Bauer, Amsterdam 1889', 'f2f4d7d5e2e3g8f6b2b3e7e6c1b2f8e7f1d3b7b6g1f3c8b7b1c3b8d7e1g1e8g8c3e2c7c5e2g3d8c7f3e5d7e5b2e5c7c6d1e2a7a6g3h5f6h5d3h7g8h7e2h5h7g8e5g7g8g7h5g4g7h7f1f3e6e5f3h3c6h6h3h6h7h6g4d7e7f6d7b7h6g7a1f1a8b8b7d7f8d8d7g4g7f8f4e5f6g7e5e6b8b7g4g6f7f6f1f6g7f6g6f6f8e8f6h8e8e7h8g7e7e6g7b7d8d6b7a6d5d4e3d4c5d4h2h4d4d3a6d3'],
  ['Wilhelm Steinitz \u2013 Curt von Bardeleben, Hastings 1895', 'e2e4e7e5g1f3b8c6f1c4f8c5c2c3g8f6d2d4e5d4c3d4c5b4b1c3d7d5e4d5f6d5e1g1c8e6c1g5b4e7c4d5e6d5c3d5d8d5g5e7c6e7f1e1f7f6d1e2d5d7a1c1c7c6d4d5c6d5f3d4e8f7d4e6h8c8e2g4g7g6e6g5f7e8e1e7e8f8e7f7f8g8f7g7g8h8g7h7'],
  ['Georg Rotlewi \u2013 Akiba Rubinstein, Lodz 1907', 'd2d4d7d5g1f3e7e6e2e3c7c5c2c4b8c6b1c3g8f6d4c5f8c5a2a3a7a6b2b4c5d6c1b2e8g8d1d2d8e7f1d3d5c4d3c4b7b5c4d3f8d8d2e2c8b7e1g1c6e5f3e5d6e5f2f4e5c7e3e4a8c8e4e5c7b6g1h1f6g4d3e4e7h4g2g3c8c3g3h4d8d2e2d2b7e4d2g2c3h3'],
  ['Richard R\u00e9ti \u2013 Savielly Tartakower, Vienna 1910', 'e2e4c7c6d2d4d7d5b1c3d5e4c3e4g8f6d1d3e7e5d4e5d8a5c1d2a5e5e1c1f6e4d3d8e8d8d2g5d8c7g5d8'],
  ['Edward Lasker \u2013 George Alan Thomas, London 1912', 'd2d4e7e6g1f3f7f5b1c3g8f6c1g5f8e7g5f6e7f6e2e4f5e4c3e4b7b6f3e5e8g8f1d3c8b7d1h5d8e7h5h7g8h7e4f6h7h6e5g4h6g5h2h4g5f4g2g3f4f3d3e2f3g2h1h2g2g1e1d2'],
  ['Stepan Levitsky \u2013 Frank Marshall, Breslau 1912', 'd2d4e7e6e2e4d7d5b1c3c7c5g1f3b8c6e4d5e6d5f1e2g8f6e1g1f8e7c1g5e8g8d4c5c8e6f3d4e7c5d4e6f7e6e2g4d8d6g4h3a8e8d1d2c5b4g5f6f8f6a1d1d6c5d2e2b4c3b2c3c5c3d1d5c6d4e2h5e8f8d5e5f6h6h5g5h6h3e5c5c3g3'],
  ['Aron Nimzowitsch \u2013 Siegbert Tarrasch, St. Petersburg 1914', 'd2d4d7d5g1f3c7c5c2c4e7e6e2e3g8f6f1d3b8c6e1g1f8d6b2b3e8g8c1b2b7b6b1d2c8b7a1c1d8e7c4d5e6d5f3h4g7g6h4f3a8d8d4c5b6c5d3b5f6e4b5c6b7c6d1c2e4d2f3d2d5d4e3d4d6h2g1h2e7h4h2g1c6g2f2f3f8e8d2e4h4h1g1f2g2f1d4d5f7f5c2c3h1g2f2e3e8e4f3e4f5f4e3f4d8f8f4e5g2h2e5e6f8e8e6d7f1b5'],
  ['Aron Nimzowitsch \u2013 Semyon Alapin, St. Petersburg 1914', 'e2e4e7e6d2d4d7d5b1c3g8f6e4d5f6d5g1f3c7c5c3d5d8d5c1e3c5d4f3d4a7a6f1e2d5g2e2f3g2g6d1d2e6e5e1c1e5d4e3d4b8c6d4f6g6f6h1e1f8e7f3c6e8f8d2d8e7d8e1e8'],
  ['Jos\u00e9 Ra\u00fal Capablanca \u2013 Frank Marshall, New York 1918', 'e2e4e7e5g1f3b8c6f1b5a7a6b5a4g8f6e1g1f8e7f1e1b7b5a4b3e8g8c2c3d7d5e4d5f6d5f3e5c6e5e1e5d5f6e5e1e7d6h2h3f6g4d1f3d8h4d2d4g4f2e1e2c8g4h3g4d6h2g1f1h2g3e2f2h4h1f1e2g3f2c1d2f2h4f3h3a8e8e2d3h1f1d3c2h4f2h3f3f1g1b3d5c7c5d4c5f2c5b2b4c5d6a2a4a6a5a4b5a5b4a1a6b4c3b1c3d6b4b5b6b4c3d2c3h7h6b6b7e8e3d5f7'],
  ['Edwin Adams \u2013 Carlos Torre, New Orleans 1920', 'e2e4e7e5g1f3d7d6d2d4e5d4d1d4b8c6f1b5c8d7b5c6d7c6b1c3g8f6e1g1f8e7c3d5c6d5e4d5e8g8c1g5c7c6c2c4c6d5c4d5f8e8f1e1a7a5e1e2a8c8a1e1d8d7g5f6e7f6d4g4d7b5g4c4b5d7c4c7d7b5a2a4b5a4e2e4a4b5c7b7'],
  ['Richard R\u00e9ti \u2013 Efim Bogoljubov, New York 1924', 'g1f3g8f6c2c4e7e6g2g3d7d5f1g2f8d6e1g1e8g8b2b3f8e8c1b2b8d7d2d4c7c6b1d2f6e4d2e4d5e4f3e5f7f5f2f3e4f3g2f3d8c7e5d7c8d7e2e4e6e5c4c5d6f8d1c2e5d4e4f5a8d8f3h5e8e5b2d4e5f5f1f5d7f5c2f5d8d4a1f1d4d8h5f7g8h8f7e8'],
  ['Richard R\u00e9ti \u2013 Alexander Alekhine, Baden-Baden 1925', 'g2g3e7e5g1f3e5e4f3d4d7d5d2d3e4d3d1d3g8f6f1g2f8b4c1d2b4d2b1d2e8g8c2c4b8a6c4d5a6b4d3c4b4d5d2b3c7c6e1g1f8e8f1d1c8g4d1d2d8c8b3c5g4h3g2f3h3g4f3g2g4h3g2f3h3g4f3h1h7h5b2b4a7a6a1c1h5h4a2a4h4g3h2g3c8c7b4b5a6b5a4b5e8e3d4f3c6b5c4b5d5c3b5b7c7b7c5b7c3e2g1h2f6e4c1c4e4f2h1g2g4e6c4c2f2g4h2h3g4e5h3h2e3f3d2e2e5g4h2h3g4e3h3h2e3c2g2f3c2d4'],
  ['Gl\u00fccksberg \u2013 Miguel Najdorf, Warsaw 1929', 'd2d4f7f5c2c4g8f6b1c3e7e6g1f3d7d5e2e3c7c6f1d3f8d6e1g1e8g8c3e2b8d7f3g5d6h2g1h1f6g4f2f4d8e8g2g3e8h5h1g2h2g1e2g1h5h2g2f3e6e5d4e5d7e5f4e5g4e5f3f4e5g6f4f3f5f4e3f4c8g4f3g4g6e5f4e5h7h5'],
  ['Esteban Canal \u2013 an amateur, Budapest 1934', 'e2e4d7d5e4d5d8d5b1c3d5a5d2d4c7c6g1f3c8g4c1f4e7e6h2h3g4f3d1f3f8b4f1e2b8d7a2a3e8c8a3b4a5a1e1d2a1h1f3c6b7c6e2a6'],
  ['Paul Keres \u2013 Edward Arlamowski, Szczawno-Zdr\u00f3j 1950', 'e2e4c7c6b1c3d7d5g1f3d5e4c3e4b8d7d1e2g8f6e4d6'],
  ['Donald Byrne \u2013 Bobby Fischer, New York 1956', 'g1f3g8f6c2c4g7g6b1c3f8g7d2d4e8g8c1f4d7d5d1b3d5c4b3c4c7c6e2e4b8d7a1d1d7b6c4c5c8g4f4g5b6a4c5a3a4c3b2c3f6e4g5e7d8b6f1c4e4c3e7c5f8e8e1f1g4e6c5b6e6c4f1g1c3e2g1f1e2d4f1g1d4e2g1f1e2c3f1g1a7b6a3b4a8a4b4b6c3d1h2h3a4a2g1h2d1f2h1e1e8e1b6d8g7f8f3e1c4d5e1f3f2e4d8b8b7b5h3h4h7h5f3e5g8g7h2g1f8c5g1f1e4g3f1e1c5b4e1d1d5b3d1c1g3e2c1b1e2c3b1c1a2c2'],
  ['Robert Byrne \u2013 Bobby Fischer, New York 1963', 'd2d4g8f6c2c4g7g6g2g3c7c6f1g2d7d5c4d5c6d5b1c3f8g7e2e3e8g8g1e2b8c6e1g1b7b6b2b3c8a6c1a3f8e8d1d2e7e5d4e5c6e5f1d1e5d3d2c2d3f2g1f2f6g4f2g1g4e3c2d2e3g2g1g2d5d4e2d4a6b7g2f1d8d7'],
  ['Bobby Fischer \u2013 Reuben Fine, New York 1963', 'e2e4e7e5g1f3b8c6f1c4f8c5b2b4c5b4c2c3b4a5d2d4e5d4e1g1d4c3d1b3d8e7b1c3g8f6c3d5f6d5e4d5c6e5f3e5e7e5c1b2e5g5h2h4g5h4b2g7h8g8f1e1e8d8b3g3'],
  ['Mikhail Tal \u2013 Georgi Tringov, Amsterdam 1964', 'e2e4g7g6d2d4f8g7b1c3d7d6g1f3c7c6c1g5d8b6d1d2b6b2a1b1b2a3f1c4a3a5e1g1e7e6f1e1a7a6g5f4e6e5d4e5d6e5d2d6a5c3e1d1b8d7c4f7e8f7f3g5f7e8d6e6'],
  ['Bobby Fischer \u2013 Boris Spassky, Reykjavik 1972', 'c2c4e7e6g1f3d7d5d2d4g8f6b1c3f8e7c1g5e8g8e2e3h7h6g5h4b7b6c4d5f6d5h4e7d8e7c3d5e6d5a1c1c8e6d1a4c7c5a4a3f8c8f1b5a7a6d4c5b6c5e1g1a8a7b5e2b8d7f3d4e7f8d4e6f7e6e3e4d5d4f2f4f8e7e4e5c8b8e2c4g8h8a3h3d7f8b2b3a6a5f4f5e6f5f1f5f8h7c1f1e7d8h3g3a7e7h2h4b8b7e5e6b7c7g3e5d8e8a2a4e8d8f1f2d8e8f2f3e8d8c4d3d8e8e5e4h7f6f5f6g7f6f3f6h8g8d3c4g8h8e4f4'],
  ['Nigel Short \u2013 Jan Timman, Tilburg 1991', 'e2e4g8f6e4e5f6d5d2d4d7d6g1f3g7g6f1c4d5b6c4b3f8g7d1e2b8c6e1g1e8g8h2h3a7a5a2a4d6e5d4e5c6d4f3d4d8d4f1e1e7e6b1d2b6d5d2f3d4c5e2e4c5b4b3c4d5b6b2b3b6c4b3c4f8e8e1d1b4c5e4h4b7b6c1e3c5c6e3h6g7h8d1d8c8b7a1d1h8g7d8d7e8f8h6g7g8g7d1d4a8e8h4f6g7g8h3h4h7h5g1h2e8c8h2g3c8e8g3f4b7c8f4g5'],
  ['Deep Blue \u2013 Garry Kasparov, New York 1997', 'e2e4c7c6d2d4d7d5b1c3d5e4c3e4b8d7e4g5g8f6f1d3e7e6g1f3h7h6g5e6d8e7e1g1f7e6d3g6e8d8c1f4b7b5a2a4c8b7f1e1f6d5f4g3d8c8a4b5c6b5d1d3b7c6g6f5e6f5e1e7f8e7c2c4'],
  ['Garry Kasparov \u2013 Veselin Topalov, Wijk aan Zee 1999', 'e2e4d7d6d2d4g8f6b1c3g7g6c1e3f8g7d1d2c7c6f2f3b7b5g1e2b8d7e3h6g7h6d2h6c8b7a2a3e7e5e1c1d8e7c1b1a7a6e2c1e8c8c1b3e5d4d1d4c6c5d4d1d7b6g2g3c8b8b3a5b7a8f1h3d6d5h6f4b8a7h1e1d5d4c3d5b6d5e4d5e7d6d1d4c5d4e1e7a7b6f4d4b6a5b2b4a5a4d4c3d6d5e7a7a8b7a7b7d5c4c3f6a4a3f6a6a3b4c2c3b4c3a6a1c3d2a1b2d2d1h3f1d8d2b7d7d2d7f1c4b5c4b2h8d7d3h8a8c4c3a8a4d1e1f3f4f7f5b1c1d3d2a4a7'],
  ['Magnus Carlsen \u2013 Sipke Ernst, Wijk aan Zee 2004', 'e2e4c7c6d2d4d7d5b1c3d5e4c3e4c8f5e4g3f5g6h2h4h7h6g1f3b8d7h4h5g6h7f1d3h7d3d1d3e7e6c1f4g8f6e1c1f8e7g3e4d8a5c1b1e8g8e4f6d7f6f3e5a8d8d3e2c6c5e5g6f7g6e2e6g8h8h5g6f6g8f4h6g7h6h1h6g8h6e6e7h6f7g6f7h8g7d1d3d8d6d3g3d6g6e7e5g7f7e5f5g6f6f5d7'],
  ['Levon Aronian \u2013 Viswanathan Anand, Wijk aan Zee 2013', 'd2d4d7d5c2c4c7c6g1f3g8f6b1c3e7e6e2e3b8d7f1d3d5c4d3c4b7b5c4d3f8d6e1g1e8g8d1c2c8b7a2a3a8c8f3g5c6c5g5h7f6g4f2f4c5d4e3d4d6c5d3e2d7e5e2g4c5d4g1h1e5g4h7f8f7f5f8g6d8f6h2h3f6g6c2e2g6h5e2d3d4e3'],
]
const PACE = 2.2 // seconds for a move, more or less
const REST = 4 // moves that the end of a match stays on the board
const beatsOf = ([, moves]) => moves.length / 4 + REST

/** The matches for a song, always the same ones: as many as fit, so that the last one ends with the song. */
function matchesFor(id, seconds) {
  let seed = 7, free = seconds / PACE
  const most = Math.max(free * .7, Math.min(free, 40)) // so that a song has more than one, unless it is short
  for (const letter of id) seed = Math.imul(seed, 31) + letter.charCodeAt() | 0
  const waiting = MATCHES.map(match => {
    seed = Math.imul(seed, 1103515245) + 12345 | 0
    return { match, place: seed >>> 8 }
  }).sort((a, b) => a.place - b.place).map(({ match }) => match), chosen = []
  for (let i; (i = waiting.findIndex(match => match !== chosen.at(-1) && beatsOf(match) <= Math.min(free, most))) >= 0;) {
    const [match] = waiting.splice(i, 1)
    waiting.push(match) // again after all the others
    chosen.push(match)
    free -= beatsOf(match)
  }
  return chosen.length ? chosen : [MATCHES.reduce((a, b) => beatsOf(a) < beatsOf(b) ? a : b)]
}

/** Plays matches on an empty svg element. Returns what shows a song at a place from 0 to 1, and tells the name of the match. */
function newBoard(svg) {
  const make = (name, parent, attributes = {}) => {
    const element = parent.appendChild(document.createElementNS('http://www.w3.org/2000/svg', name))
    for (const key in attributes) element.setAttribute(key, attributes[key])
    return element
  }
  const marks = [0, 1].map(() => make('rect', svg, { width: 24, height: 24 })), pieces = make('g', svg)
  const KINDS = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
  const squareOf = (moves, i) => moves.charCodeAt(i) - 97 + 8 * (moves[i + 1] - 1) // a1 is 0, h8 is 63
  const at = (square, lift = 0) => `translate(${square % 8 * 24}px, ${(7 - (square >> 3)) * 24 - lift}px)`
  let squares = [], shownMatch, shownMove // squares: the piece on each
  let song, length, matches, beats

  function setUp() {
    pieces.replaceChildren()
    squares = Array.from('RNBQKBNRPPPPPPPP' + ' '.repeat(32) + 'pppppppprnbqkbnr', letter => letter === ' ' ? undefined
      : make('path', pieces, { class: letter < 'a' ? 'white' : 'black', d: PIECES[KINDS[letter.toLowerCase()]] }))
  }
  function carry(from, to, jumps) {
    const piece = squares[from], taken = squares[to]
    squares[to] = piece
    squares[from] = undefined
    piece.style.transform = at(to)
    if (!jumps) return taken?.remove()
    pieces.append(piece) // above the others
    const middle = `translate(${(from % 8 + to % 8) * 12}px, ${(14 - (from >> 3) - (to >> 3)) * 12 - 7}px)`
    piece.animate([{ transform: at(from) }, { transform: middle }, { transform: at(to) }], { duration: 320, easing: 'ease-in-out' })
    if (taken) taken.animate([{}, { opacity: 0 }], 320).onfinish = () => taken.remove()
  }
  function move(moves, n, jumps) {
    const from = squareOf(moves, n * 4), to = squareOf(moves, n * 4 + 2), isKing = squares[from].getAttribute('d') === PIECES.king
    carry(from, to, jumps)
    if (isKing && Math.abs(to - from) === 2) carry(to > from ? to + 1 : to - 2, (from + to) / 2, jumps) // castling: the rook too
  }
  return (id, seconds, f, isCalm) => {
    if (id !== song || seconds !== length) {
      [song, length] = [id, seconds]
      matches = matchesFor(id, seconds)
      beats = matches.reduce((sum, match) => sum + beatsOf(match), 0)
    }
    let beat = Math.min(beats - 1, Math.floor(f * beats)), i = 0
    while (beat >= beatsOf(matches[i])) beat -= beatsOf(matches[i++])
    const [name, moves] = matches[i], count = moves.length / 4, isSame = i === shownMatch?.i && moves === shownMatch.moves
    if (isSame && beat === shownMove) return name
    const isNext = isSame && beat === shownMove + 1, jumps = isNext && !isCalm
    if (!isNext) {
      setUp()
      squares.forEach((piece, square) => { if (piece) piece.style.transform = at(square) })
    }
    for (let n = isNext ? shownMove : 0; n < Math.min(beat, count); n++) move(moves, n, jumps)
    const last = Math.min(beat, count) - 1
    marks.forEach((mark, end) => {
      mark.style.display = last < 0 ? 'none' : ''
      if (last >= 0) mark.style.transform = at(squareOf(moves, last * 4 + end * 2))
    })
    if (beat > count) { // the king of who would be next lies down
      const square = squares.findIndex(piece => piece?.getAttribute('d') === PIECES.king && piece.classList.contains(count % 2 ? 'black' : 'white'))
      const king = squares[square], turned = angle => `${at(square)} translate(12px, 12px) rotate(${angle}deg) translate(-12px, -12px)`
      if (jumps && beat === count + 1) king.animate([{ transform: turned(0) }, { transform: turned(90) }], { duration: 400, easing: 'ease-in' })
      king.style.transform = turned(90)
    }
    shownMatch = { i, moves }
    shownMove = beat
    return name
  }
}
