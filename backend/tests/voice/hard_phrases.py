"""What made games have and the samples don't, with the words the voice should get for it.

`test_words.py` checks the words. `listen.py` lets speech-to-text write down what it hears.
"""

HARD = {
    # Fractions
    "1/2": "one half",
    "3/4": "three quarters",
    "2/3": "two thirds",
    "5/8": "five over eight",
    "7/12": "seven over twelve",
    "5/4": "five quarters",
    "13/52": "thirteen over fifty-two",
    "1/4 of 12": "one quarter of twelve",
    "1 1/2": "one and a half",
    "2 3/4": "two and three quarters",
    "3 1/8": "three and one over eight",
    "4/7 + 2/7 = 6/7": "four over seven plus two over seven equals six over seven",
    "1/4 < 1/3": "one quarter is less than one third",
    # Times
    "half past 2": "half past two",
    "2:30": "two thirty",
    "7:00": "seven o'clock",
    "6:05": "six oh five",
    "14:30": "fourteen thirty",
    "14:00": "fourteen hundred",
    "08:05": "oh eight oh five",
    "00:15": "zero fifteen",
    "3:15 pm": "three fifteen P M",
    "From 6:15 to 7:00 is 45 mins.": "From six fifteen to seven o'clock is forty-five minutes.",
    "1 h 30 min": "one hour thirty minutes",
    "60 s": "sixty seconds",
    "12 March": "the twelfth of March",
    # Units
    "5 cm": "five centimeters",
    "1 m": "one meter",
    "2 km": "two kilometers",
    "1.5 kg": "one point five kilograms",
    "250 ml": "two hundred and fifty millilitres",
    "1/2 kg": "half a kilogram",
    "3/4 l": "three quarters of a litre",
    "12 cm²": "twelve square centimeters",
    "8 cm³": "eight cubic centimeters",
    "\N{MINUS SIGN}5 °C": "minus five degrees Celsius",
    "90°": "ninety degrees",
    # Money and percent
    "£2.50": "two pounds fifty",
    "£3.05": "three pounds and five pennies",
    "£0.75": "seventy-five pence",
    "20p": "twenty pence",
    "RM4.50": "four ringgit fifty",
    "$1": "one dollar",
    "12.5%": "twelve point five percent",
    # Below zero, and decimals
    "\N{MINUS SIGN}12": "minus twelve",
    "3 \N{MINUS SIGN} \N{MINUS SIGN}5": "three take away minus five",
    "\N{MINUS SIGN}3 + 7 = 4": "minus three plus seven equals four",
    "0.25": "nought point two five",
    "1.05": "one point nought five",
    # Sums
    "(3 + 4) × 2": "open bracket three plus four close bracket times two",
    "20 ÷ (2 + 3)": "twenty divided by open bracket two plus three close bracket",
    "6 + ? = 10": "six plus what equals ten",
    "20-6": "twenty take away six",
    "25 x 5": "twenty-five times five",
    "17 ÷ 5 = 3 r 2": "seventeen divided by five equals three remainder two",
    "6²": "six squared",
    "If g = 13, what is g + 20?": "If G equals thirteen, what is G plus twenty?",
    # Gaps, and a measure in front of a thing
    "3/□ = 1/2": "three over what equals one half",
    "□ + 4 = 10": "what plus four equals ten",
    "£1 = □p": "one pound equals what pence",
    "a 3 m rope": "a three meter rope",
    # Orders and rows
    "1st": "first",
    "3rd": "third",
    "21st": "twenty-first",
    "15, 20, 25": "fifteen, twenty, twenty-five",
    "5, 10, __, 20": "five, ten, what, twenty",
    "Count in 5s from 10.": "Count in fives from ten.",
    "10-15": "ten to fifteen",
    "The ratio is 2:3.": "The ratio is two to three.",
    "3D shapes": "three D shapes",
    # English, Science and Computing
    "Yesterday I ___ my toy to school.": "Yesterday I blank my toy to school.",
    "r__n": "r blank n",
    "photosynthesis": "photosynthesis",
    "The binary number 101 is 5.": "The binary number one zero one is five.",
    "1010 in binary": "one zero one zero in binary",
    "Repeat 4 times: hop, clap": "Repeat four times: hop, clap",
    "345,678 to the nearest 1,000: 346,000": (
        "three hundred and forty-five thousand six hundred and seventy-eight"
        " to the nearest one thousand: three hundred and forty-six thousand"
    ),
}
