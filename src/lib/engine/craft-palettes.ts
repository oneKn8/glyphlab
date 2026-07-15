import type { CraftId } from './types'

// Physical craft palette metadata. Every color triple (name, code, hex) is drawn
// from a real, cited public dataset - see the source comment above each block.
// The `code` is the craft's authoritative ordering key that a builder actually
// uses to buy or place the piece: BrickLink color id, Perler product code, DMC
// floss code, yarn shade name, or Minecraft block id. Hex is a screen-preview
// approximation only; where no vendor publishes machine-readable RGB the honest
// caveat is stated inline. No RGB value here is invented.

export interface CraftPaletteColor {
  name: string
  code: string
  hex: string
}

export interface CraftPalette {
  title: string
  colors: CraftPaletteColor[]
  // Physical cell size in millimetres, or null when the size is count/gauge based
  // (cross-stitch is aida-count driven; knit is gauge driven; mc is virtual).
  cellMm: number | null
  unit: string
  // Cross-stitch chart symbols, one distinct glyph assigned per used color.
  symbols?: string[]
  // Perler standard square pegboard size in pegs per side.
  boardSize?: number
  // Selectable cross-stitch fabric counts (stitches per inch).
  aidaCounts?: number[]
  // Knit stitch aspect (height / width): knit stitches are wider than tall.
  stitchAspect?: number
}

// LEGO 1x1 plate colors (part 3024). Color id + current name from BrickLink's
// official v2 Color Guide (v2.bricklink.com/catalog/color-guide); hex from
// Rebrickable's public colors.csv (cdn.rebrickable.com), matched by exact name.
// CAVEAT: there is no single canonical RGB for a LEGO color - LEGO, LDraw,
// BrickLink and Rebrickable each publish slightly different hex for the same
// physical color. These are Rebrickable's approximations, fine for an on-screen
// mosaic; the load-bearing, authoritative value for ordering bricks is the
// BrickLink color id in `code`, not the hex. All 45 are solid/opaque colors.
const LEGO_COLORS: CraftPaletteColor[] = [
  { name: 'White', code: '1', hex: '#FFFFFF' },
  { name: 'Very Light Bluish Gray', code: '99', hex: '#E6E3E0' },
  { name: 'Light Bluish Gray', code: '86', hex: '#A0A5A9' },
  { name: 'Dark Bluish Gray', code: '85', hex: '#6C6E68' },
  { name: 'Black', code: '11', hex: '#05131D' },
  { name: 'Dark Red', code: '59', hex: '#720E0F' },
  { name: 'Red', code: '5', hex: '#C91A09' },
  { name: 'Coral', code: '220', hex: '#FF698F' },
  { name: 'Dark Orange', code: '68', hex: '#A95500' },
  { name: 'Orange', code: '4', hex: '#FE8A18' },
  { name: 'Medium Orange', code: '31', hex: '#FFA70B' },
  { name: 'Bright Light Orange', code: '110', hex: '#F8BB3D' },
  { name: 'Reddish Brown', code: '88', hex: '#582A12' },
  { name: 'Dark Brown', code: '120', hex: '#352100' },
  { name: 'Nougat', code: '28', hex: '#D09168' },
  { name: 'Medium Nougat', code: '150', hex: '#AA7D55' },
  { name: 'Light Nougat', code: '90', hex: '#F6D7B3' },
  { name: 'Dark Tan', code: '69', hex: '#958A73' },
  { name: 'Tan', code: '2', hex: '#E4CD9E' },
  { name: 'Yellow', code: '3', hex: '#F2CD37' },
  { name: 'Bright Light Yellow', code: '103', hex: '#FFF03A' },
  { name: 'Lime', code: '34', hex: '#BBE90B' },
  { name: 'Yellowish Green', code: '158', hex: '#DFEEA5' },
  { name: 'Olive Green', code: '155', hex: '#9B9A5A' },
  { name: 'Bright Green', code: '36', hex: '#4B9F4A' },
  { name: 'Green', code: '6', hex: '#237841' },
  { name: 'Dark Green', code: '80', hex: '#184632' },
  { name: 'Sand Green', code: '48', hex: '#A0BCAC' },
  { name: 'Dark Turquoise', code: '39', hex: '#008F9B' },
  { name: 'Light Aqua', code: '152', hex: '#ADC3C0' },
  { name: 'Medium Azure', code: '156', hex: '#36AEBF' },
  { name: 'Dark Azure', code: '153', hex: '#078BC9' },
  { name: 'Medium Blue', code: '42', hex: '#5A93DB' },
  { name: 'Blue', code: '7', hex: '#0055BF' },
  { name: 'Dark Blue', code: '63', hex: '#0A3463' },
  { name: 'Bright Light Blue', code: '105', hex: '#9FC3E9' },
  { name: 'Sand Blue', code: '55', hex: '#6074A1' },
  { name: 'Dark Purple', code: '89', hex: '#3F3691' },
  { name: 'Medium Lavender', code: '157', hex: '#AC78BA' },
  { name: 'Lavender', code: '154', hex: '#E1D5ED' },
  { name: 'Purple', code: '24', hex: '#81007B' },
  { name: 'Magenta', code: '71', hex: '#923978' },
  { name: 'Dark Pink', code: '47', hex: '#C870A0' },
  { name: 'Bright Pink', code: '104', hex: '#E4ADC8' },
  { name: 'Light Purple', code: '93', hex: '#CD6298' },
]

// Perler midi (5mm) standard solid colors. Product codes are Perler's official
// SKUs (80-190xx core line, 80-15xxx open-stock adds); hex from the maxcleme/
// beadcolors community dataset (beadcolors.eremes.xyz/raw/perler.csv), which
// alone pairs each color with its official code, cross-checked against the
// hank/perler-bead-map and pixel-beads.com charts. Bead diameter 5mm and the
// 29x29 square pegboard confirmed via hamabeads.com official sizes. CAVEAT:
// Perler publishes no machine-readable hex, so these community-measured values
// are approximate screen renderings, not brand-exact color.
const PERLER_COLORS: CraftPaletteColor[] = [
  { name: 'White', code: '80-19001', hex: '#EAEFEE' },
  { name: 'Creme', code: '80-19002', hex: '#E1E2BB' },
  { name: 'Yellow', code: '80-19003', hex: '#E7CE3E' },
  { name: 'Orange', code: '80-19004', hex: '#EB7B31' },
  { name: 'Red', code: '80-19005', hex: '#B0353C' },
  { name: 'Bubblegum', code: '80-19006', hex: '#D8729A' },
  { name: 'Purple', code: '80-19007', hex: '#684B86' },
  { name: 'Dark Blue', code: '80-19008', hex: '#0E5092' },
  { name: 'Light Blue', code: '80-19009', hex: '#278CC9' },
  { name: 'Dark Green', code: '80-19010', hex: '#007B4E' },
  { name: 'Light Green', code: '80-19011', hex: '#18C7B1' },
  { name: 'Brown', code: '80-19012', hex: '#674C44' },
  { name: 'Grey', code: '80-19017', hex: '#909497' },
  { name: 'Black', code: '80-19018', hex: '#323234' },
  { name: 'Rust', code: '80-19020', hex: '#995043' },
  { name: 'Light Brown', code: '80-19021', hex: '#936848' },
  { name: 'Peach', code: '80-19033', hex: '#E9BFB9' },
  { name: 'Tan', code: '80-19035', hex: '#C5AC90' },
  { name: 'Magenta', code: '80-19038', hex: '#E04284' },
  { name: 'Pastel Blue', code: '80-19052', hex: '#4A9CCF' },
  { name: 'Pastel Green', code: '80-19053', hex: '#6DCC94' },
  { name: 'Pastel Lavender', code: '80-19054', hex: '#937FBF' },
  { name: 'Pastel Yellow', code: '80-19056', hex: '#E9E290' },
  { name: 'Cheddar', code: '80-19057', hex: '#FBB146' },
  { name: 'Toothpaste', code: '80-19058', hex: '#96D1D4' },
  { name: 'Hot Coral', code: '80-19059', hex: '#DD595B' },
  { name: 'Plum', code: '80-19060', hex: '#A75D9D' },
  { name: 'Kiwi Lime', code: '80-19061', hex: '#69B845' },
  { name: 'Turquoise', code: '80-19062', hex: '#0098C5' },
  { name: 'Blush', code: '80-19063', hex: '#F99297' },
  { name: 'Periwinkle Blue', code: '80-19070', hex: '#6683B7' },
  { name: 'Light Pink', code: '80-19079', hex: '#E1BCCE' },
  { name: 'Green', code: '80-19080', hex: '#4DAB64' },
  { name: 'Pink', code: '80-19083', hex: '#D45496' },
  { name: 'Raspberry', code: '80-19088', hex: '#983864' },
  { name: 'Butterscotch', code: '80-19090', hex: '#DA9964' },
  { name: 'Parrot Green', code: '80-19091', hex: '#009188' },
  { name: 'Dark Grey', code: '80-19092', hex: '#585C61' },
  { name: 'Blueberry Creme', code: '80-19093', hex: '#85A8E3' },
  { name: 'Cranapple', code: '80-19096', hex: '#843947' },
  { name: 'Prickly Pear', code: '80-19097', hex: '#BBC938' },
  { name: 'Sand', code: '80-19098', hex: '#E5BE9E' },
  { name: 'Evergreen', code: '80-15179', hex: '#305545' },
  { name: 'Light Grey', code: '80-15181', hex: '#B3BAB8' },
  { name: 'Lavender', code: '80-15182', hex: '#AF9FCE' },
  { name: 'Cherry', code: '80-15961', hex: '#9D2B3A' },
  { name: 'Tomato', code: '80-15211', hex: '#D14337' },
  { name: 'Sky', code: '80-15216', hex: '#4AC0D8' },
  { name: 'Teal', code: '80-15218', hex: '#047F8A' },
  { name: 'Olive', code: '80-15220', hex: '#696E31' },
]

// DMC cotton floss subset (125 colors). Codes are DMC's own floss numbers (plus
// the non-numeric B5200 / Blanc / Ecru). Hex from the modern DMC-to-RGB
// calibration mirrored by adrianj/CrossStitchCreator, cross-verified across
// floss.maxxmint.com and dmc.crazyartzone.com (three independent sources agreed
// exactly on every sampled code). DMC 309 was deliberately excluded: the source
// row (86,74,74) is a data error for that shade.
const DMC_COLORS: CraftPaletteColor[] = [
  { code: 'B5200', name: 'Snow White', hex: '#FFFFFF' },
  { code: 'Blanc', name: 'White', hex: '#FCFBF8' },
  { code: 'Ecru', name: 'Ecru', hex: '#F0EADA' },
  { code: '712', name: 'Cream', hex: '#FFFBEF' },
  { code: '762', name: 'Pearl Gray Very Light', hex: '#ECECEC' },
  { code: '415', name: 'Pearl Gray', hex: '#D3D3D6' },
  { code: '318', name: 'Steel Gray Light', hex: '#ABABAB' },
  { code: '414', name: 'Steel Gray Dark', hex: '#8C8C8C' },
  { code: '317', name: 'Pewter Gray', hex: '#6C6C6C' },
  { code: '413', name: 'Pewter Gray Dark', hex: '#565656' },
  { code: '310', name: 'Black', hex: '#000000' },
  { code: '666', name: 'Bright Red', hex: '#E31D42' },
  { code: '321', name: 'Red', hex: '#C72B3B' },
  { code: '498', name: 'Red Dark', hex: '#A7132B' },
  { code: '814', name: 'Garnet Dark', hex: '#7B001B' },
  { code: '349', name: 'Coral Dark', hex: '#D21035' },
  { code: '352', name: 'Coral Light', hex: '#FD9C97' },
  { code: '353', name: 'Peach', hex: '#FED7CC' },
  { code: '3712', name: 'Salmon Medium', hex: '#F18787' },
  { code: '818', name: 'Baby Pink', hex: '#FFDFD9' },
  { code: '776', name: 'Pink Medium', hex: '#FCB0B9' },
  { code: '899', name: 'Rose Medium', hex: '#F27688' },
  { code: '335', name: 'Rose', hex: '#EE546E' },
  { code: '3805', name: 'Cyclamen Pink', hex: '#F3478B' },
  { code: '601', name: 'Cranberry Dark', hex: '#D1286A' },
  { code: '3687', name: 'Mauve', hex: '#C96B70' },
  { code: '3685', name: 'Mauve Very Dark', hex: '#881531' },
  { code: '718', name: 'Plum', hex: '#9C2462' },
  { code: '211', name: 'Lavender Light', hex: '#E3CBE3' },
  { code: '210', name: 'Lavender Medium', hex: '#C39FC3' },
  { code: '208', name: 'Lavender Very Dark', hex: '#835B8B' },
  { code: '553', name: 'Violet', hex: '#A3638B' },
  { code: '552', name: 'Violet Medium', hex: '#803A6B' },
  { code: '550', name: 'Violet Very Dark', hex: '#5C184E' },
  { code: '341', name: 'Blue Violet Light', hex: '#B7BFDD' },
  { code: '340', name: 'Blue Violet Medium', hex: '#ADA7C7' },
  { code: '793', name: 'Cornflower Blue Medium', hex: '#707DA2' },
  { code: '792', name: 'Cornflower Blue Dark', hex: '#555B7B' },
  { code: '800', name: 'Delft Blue Pale', hex: '#C0CCDE' },
  { code: '799', name: 'Delft Blue Medium', hex: '#748EB6' },
  { code: '798', name: 'Delft Blue Dark', hex: '#466A8E' },
  { code: '797', name: 'Royal Blue', hex: '#13477D' },
  { code: '796', name: 'Royal Blue Dark', hex: '#11416D' },
  { code: '820', name: 'Royal Blue Very Dark', hex: '#0E365C' },
  { code: '826', name: 'Blue Medium', hex: '#6B9EBF' },
  { code: '824', name: 'Blue Very Dark', hex: '#396987' },
  { code: '3325', name: 'Baby Blue Light', hex: '#B8D2E6' },
  { code: '334', name: 'Baby Blue Medium', hex: '#739FC1' },
  { code: '322', name: 'Baby Blue Dark', hex: '#5A8FB8' },
  { code: '336', name: 'Navy Blue', hex: '#253B73' },
  { code: '996', name: 'Electric Blue Medium', hex: '#30C2EC' },
  { code: '995', name: 'Electric Blue Dark', hex: '#2696B6' },
  { code: '3846', name: 'Turquoise Bright Light', hex: '#06E3E6' },
  { code: '807', name: 'Peacock Blue', hex: '#64ABBA' },
  { code: '597', name: 'Turquoise', hex: '#5BA3B3' },
  { code: '519', name: 'Sky Blue', hex: '#7EB1C8' },
  { code: '964', name: 'Sea Green Light', hex: '#A9E2D8' },
  { code: '959', name: 'Sea Green Medium', hex: '#59C7B4' },
  { code: '958', name: 'Sea Green Dark', hex: '#3EB6A1' },
  { code: '991', name: 'Aquamarine Dark', hex: '#477B6E' },
  { code: '563', name: 'Jade Light', hex: '#8FC098' },
  { code: '562', name: 'Jade Medium', hex: '#53976A' },
  { code: '505', name: 'Jade Green', hex: '#338362' },
  { code: '502', name: 'Blue Green', hex: '#5B9071' },
  { code: '500', name: 'Blue Green Very Dark', hex: '#044D33' },
  { code: '912', name: 'Emerald Green Light', hex: '#1B9D6B' },
  { code: '909', name: 'Emerald Green Very Dark', hex: '#156F49' },
  { code: '368', name: 'Pistachio Green Light', hex: '#A6C298' },
  { code: '320', name: 'Pistachio Green Medium', hex: '#69885A' },
  { code: '319', name: 'Pistachio Green Very Dark', hex: '#205F2E' },
  { code: '989', name: 'Forest Green', hex: '#8DA675' },
  { code: '987', name: 'Forest Green Dark', hex: '#587141' },
  { code: '3346', name: 'Hunter Green', hex: '#406A3A' },
  { code: '3345', name: 'Hunter Green Dark', hex: '#1B5915' },
  { code: '700', name: 'Green Bright', hex: '#07731B' },
  { code: '699', name: 'Green', hex: '#056517' },
  { code: '704', name: 'Chartreuse Bright', hex: '#9ECF34' },
  { code: '907', name: 'Parrot Green Light', hex: '#C7E666' },
  { code: '906', name: 'Parrot Green Medium', hex: '#7FB335' },
  { code: '445', name: 'Lemon Light', hex: '#FFFB8B' },
  { code: '307', name: 'Lemon', hex: '#FDED54' },
  { code: '973', name: 'Canary Bright', hex: '#FFE300' },
  { code: '444', name: 'Lemon Dark', hex: '#FFD600' },
  { code: '726', name: 'Topaz Light', hex: '#FDD755' },
  { code: '743', name: 'Yellow Medium', hex: '#FED376' },
  { code: '676', name: 'Old Gold Light', hex: '#E5CE97' },
  { code: '729', name: 'Old Gold Medium', hex: '#D0A53E' },
  { code: '680', name: 'Old Gold Dark', hex: '#BC8D0E' },
  { code: '782', name: 'Topaz Dark', hex: '#AE7720' },
  { code: '972', name: 'Canary Deep', hex: '#FFB515' },
  { code: '742', name: 'Tangerine Light', hex: '#FFBF57' },
  { code: '741', name: 'Tangerine Medium', hex: '#FFA32B' },
  { code: '740', name: 'Tangerine', hex: '#FF8B00' },
  { code: '971', name: 'Pumpkin', hex: '#F67F00' },
  { code: '946', name: 'Burnt Orange Medium', hex: '#EB6307' },
  { code: '606', name: 'Orange Red Bright', hex: '#FA3203' },
  { code: '3341', name: 'Apricot', hex: '#FCAB98' },
  { code: '3340', name: 'Apricot Medium', hex: '#FF836F' },
  { code: '945', name: 'Tawny', hex: '#FBD5BB' },
  { code: '754', name: 'Peach Light', hex: '#F7CBBF' },
  { code: '758', name: 'Terra Cotta Very Light', hex: '#EEAA9B' },
  { code: '356', name: 'Terra Cotta Medium', hex: '#C56A5B' },
  { code: '3064', name: 'Desert Sand', hex: '#C48E70' },
  { code: '407', name: 'Desert Sand Medium', hex: '#BB8161' },
  { code: '738', name: 'Tan Very Light', hex: '#ECCC9E' },
  { code: '437', name: 'Tan Light', hex: '#E4BB8E' },
  { code: '436', name: 'Tan', hex: '#CB9051' },
  { code: '435', name: 'Brown Very Light', hex: '#B87748' },
  { code: '434', name: 'Brown Light', hex: '#985E33' },
  { code: '433', name: 'Brown Medium', hex: '#7A451F' },
  { code: '801', name: 'Coffee Brown Dark', hex: '#653919' },
  { code: '3371', name: 'Black Brown', hex: '#1E1108' },
  { code: '977', name: 'Golden Brown Light', hex: '#DC9C56' },
  { code: '400', name: 'Mahogany Dark', hex: '#8F430F' },
  { code: '301', name: 'Mahogany Medium', hex: '#B35F2B' },
  { code: '422', name: 'Hazelnut Brown Light', hex: '#C69F7B' },
  { code: '420', name: 'Hazelnut Brown Dark', hex: '#A07042' },
  { code: '842', name: 'Beige Brown Very Light', hex: '#D1BAA1' },
  { code: '841', name: 'Beige Brown Light', hex: '#B69B7E' },
  { code: '840', name: 'Beige Brown Medium', hex: '#9A7C5C' },
  { code: '839', name: 'Beige Brown Dark', hex: '#675541' },
  { code: '3032', name: 'Mocha Brown Medium', hex: '#B39F8B' },
  { code: '648', name: 'Beaver Gray Light', hex: '#BCB4AC' },
  { code: '645', name: 'Beaver Gray Very Dark', hex: '#6E655C' },
  { code: '451', name: 'Shell Gray Dark', hex: '#917B73' },
]

// Cross-stitch chart symbols: one distinct glyph per used color, most-distinct
// first so the most-used colors get the most recognizable marks. All 45 are pure
// printable US-ASCII (render in any font), with the classic look-alike traps
// (0/O, 1/l/I, 8/B) deliberately excluded. Source: dmc.json symbol set.
const STITCH_SYMBOLS: string[] = [...'XO@#%&*HAEKMWZSVYUTNRPFLCDGJBQ+=?!$2345679<>~']

// Minecraft blocks (16 wool + 16 concrete + 16 terracotta), Java 1.13+ flattened
// ids. RGB are the game's canonical MAP base colors (minecraft.wiki Map item
// format "Base colors" table) - the correct dataset for matching pixels to
// blocks. CAVEAT: wool and concrete of the same dye SHARE a map base color, so
// their hex is identical here; the vivid concrete texture average is not a
// citable published value, so it was not invented. Terracotta has its own 16
// distinct base colors. On exact ties, nearest-match resolves to the first
// listed (wool), which is the cheaper build material.
const MINECRAFT_COLORS: CraftPaletteColor[] = [
  { code: 'minecraft:white_wool', name: 'White Wool', hex: '#FFFFFF' },
  { code: 'minecraft:orange_wool', name: 'Orange Wool', hex: '#D87F33' },
  { code: 'minecraft:magenta_wool', name: 'Magenta Wool', hex: '#B24CD8' },
  { code: 'minecraft:light_blue_wool', name: 'Light Blue Wool', hex: '#6699D8' },
  { code: 'minecraft:yellow_wool', name: 'Yellow Wool', hex: '#E5E533' },
  { code: 'minecraft:lime_wool', name: 'Lime Wool', hex: '#7FCC19' },
  { code: 'minecraft:pink_wool', name: 'Pink Wool', hex: '#F27FA5' },
  { code: 'minecraft:gray_wool', name: 'Gray Wool', hex: '#4C4C4C' },
  { code: 'minecraft:light_gray_wool', name: 'Light Gray Wool', hex: '#999999' },
  { code: 'minecraft:cyan_wool', name: 'Cyan Wool', hex: '#4C7F99' },
  { code: 'minecraft:purple_wool', name: 'Purple Wool', hex: '#7F3FB2' },
  { code: 'minecraft:blue_wool', name: 'Blue Wool', hex: '#334CB2' },
  { code: 'minecraft:brown_wool', name: 'Brown Wool', hex: '#664C33' },
  { code: 'minecraft:green_wool', name: 'Green Wool', hex: '#667F33' },
  { code: 'minecraft:red_wool', name: 'Red Wool', hex: '#993333' },
  { code: 'minecraft:black_wool', name: 'Black Wool', hex: '#191919' },
  { code: 'minecraft:white_concrete', name: 'White Concrete', hex: '#FFFFFF' },
  { code: 'minecraft:orange_concrete', name: 'Orange Concrete', hex: '#D87F33' },
  { code: 'minecraft:magenta_concrete', name: 'Magenta Concrete', hex: '#B24CD8' },
  { code: 'minecraft:light_blue_concrete', name: 'Light Blue Concrete', hex: '#6699D8' },
  { code: 'minecraft:yellow_concrete', name: 'Yellow Concrete', hex: '#E5E533' },
  { code: 'minecraft:lime_concrete', name: 'Lime Concrete', hex: '#7FCC19' },
  { code: 'minecraft:pink_concrete', name: 'Pink Concrete', hex: '#F27FA5' },
  { code: 'minecraft:gray_concrete', name: 'Gray Concrete', hex: '#4C4C4C' },
  { code: 'minecraft:light_gray_concrete', name: 'Light Gray Concrete', hex: '#999999' },
  { code: 'minecraft:cyan_concrete', name: 'Cyan Concrete', hex: '#4C7F99' },
  { code: 'minecraft:purple_concrete', name: 'Purple Concrete', hex: '#7F3FB2' },
  { code: 'minecraft:blue_concrete', name: 'Blue Concrete', hex: '#334CB2' },
  { code: 'minecraft:brown_concrete', name: 'Brown Concrete', hex: '#664C33' },
  { code: 'minecraft:green_concrete', name: 'Green Concrete', hex: '#667F33' },
  { code: 'minecraft:red_concrete', name: 'Red Concrete', hex: '#993333' },
  { code: 'minecraft:black_concrete', name: 'Black Concrete', hex: '#191919' },
  { code: 'minecraft:white_terracotta', name: 'White Terracotta', hex: '#D1B1A1' },
  { code: 'minecraft:orange_terracotta', name: 'Orange Terracotta', hex: '#9F5224' },
  { code: 'minecraft:magenta_terracotta', name: 'Magenta Terracotta', hex: '#95576C' },
  { code: 'minecraft:light_blue_terracotta', name: 'Light Blue Terracotta', hex: '#706C8A' },
  { code: 'minecraft:yellow_terracotta', name: 'Yellow Terracotta', hex: '#BA8524' },
  { code: 'minecraft:lime_terracotta', name: 'Lime Terracotta', hex: '#677535' },
  { code: 'minecraft:pink_terracotta', name: 'Pink Terracotta', hex: '#A04D4E' },
  { code: 'minecraft:gray_terracotta', name: 'Gray Terracotta', hex: '#392923' },
  { code: 'minecraft:light_gray_terracotta', name: 'Light Gray Terracotta', hex: '#876B62' },
  { code: 'minecraft:cyan_terracotta', name: 'Cyan Terracotta', hex: '#575C5C' },
  { code: 'minecraft:purple_terracotta', name: 'Purple Terracotta', hex: '#7A4958' },
  { code: 'minecraft:blue_terracotta', name: 'Blue Terracotta', hex: '#4C3E5C' },
  { code: 'minecraft:brown_terracotta', name: 'Brown Terracotta', hex: '#4C3223' },
  { code: 'minecraft:green_terracotta', name: 'Green Terracotta', hex: '#4C522A' },
  { code: 'minecraft:red_terracotta', name: 'Red Terracotta', hex: '#8E3C2E' },
  { code: 'minecraft:black_terracotta', name: 'Black Terracotta', hex: '#251610' },
]

// Knit yarn palette (26 generic craft shades). HONEST CAVEAT: no yarn maker
// (Red Heart / Yarnspirations included) publishes machine-readable hex - their
// shade cards give names and product numbers only. To avoid guessing, every hex
// is a precise W3C CSS Color Module named color (w3.org/TR/css-color-4), paired
// with a common generic yarn shade name (several match real Red Heart Super
// Saver shades). These are representative chart colors, not brand-exact yarn.
// The `code` is the shade name, since that is what a knitter buys by.
const KNIT_COLORS: CraftPaletteColor[] = [
  { name: 'White', code: 'White', hex: '#FFFFFF' },
  { name: 'Black', code: 'Black', hex: '#000000' },
  { name: 'Grey Heather', code: 'Grey Heather', hex: '#808080' },
  { name: 'Light Grey', code: 'Light Grey', hex: '#DCDCDC' },
  { name: 'Cherry Red', code: 'Cherry Red', hex: '#FF0000' },
  { name: 'Crimson', code: 'Crimson', hex: '#DC143C' },
  { name: 'Coral', code: 'Coral', hex: '#FF7F50' },
  { name: 'Carrot / Orange', code: 'Carrot / Orange', hex: '#FFA500' },
  { name: 'Gold', code: 'Gold', hex: '#FFD700' },
  { name: 'Bright Yellow', code: 'Bright Yellow', hex: '#FFFF00' },
  { name: 'Cream / Aran', code: 'Cream / Aran', hex: '#FFF8DC' },
  { name: 'Olive', code: 'Olive', hex: '#808000' },
  { name: 'Kelly Green', code: 'Kelly Green', hex: '#008000' },
  { name: 'Paddy Green', code: 'Paddy Green', hex: '#228B22' },
  { name: 'Sea Green', code: 'Sea Green', hex: '#2E8B57' },
  { name: 'Teal', code: 'Teal', hex: '#008080' },
  { name: 'Turquoise', code: 'Turquoise', hex: '#40E0D0' },
  { name: 'Sky Blue', code: 'Sky Blue', hex: '#87CEEB' },
  { name: 'Royal Blue', code: 'Royal Blue', hex: '#4169E1' },
  { name: 'Navy', code: 'Navy', hex: '#000080' },
  { name: 'Purple', code: 'Purple', hex: '#800080' },
  { name: 'Orchid', code: 'Orchid', hex: '#DA70D6' },
  { name: 'Hot Pink', code: 'Hot Pink', hex: '#FF69B4' },
  { name: 'Light Pink', code: 'Light Pink', hex: '#FFB6C1' },
  { name: 'Coffee / Chocolate', code: 'Coffee / Chocolate', hex: '#8B4513' },
  { name: 'Buff / Tan', code: 'Buff / Tan', hex: '#D2B48C' },
]

export const CRAFT_PALETTES: Record<CraftId, CraftPalette> = {
  lego: {
    title: 'LEGO plate mosaic',
    colors: LEGO_COLORS,
    cellMm: 8.0,
    unit: 'plates',
  },
  perler: {
    title: 'Perler / Hama beads',
    colors: PERLER_COLORS,
    cellMm: 5.0,
    unit: 'beads',
    boardSize: 29,
  },
  stitch: {
    title: 'Cross-stitch (DMC floss)',
    colors: DMC_COLORS,
    cellMm: null,
    unit: 'stitches',
    symbols: STITCH_SYMBOLS,
    aidaCounts: [11, 14, 16, 18],
  },
  knit: {
    title: 'Knitting chart',
    colors: KNIT_COLORS,
    cellMm: null,
    unit: 'stitches',
    stitchAspect: 0.78,
  },
  mc: {
    title: 'Minecraft blocks',
    colors: MINECRAFT_COLORS,
    cellMm: null,
    unit: 'blocks',
  },
}
