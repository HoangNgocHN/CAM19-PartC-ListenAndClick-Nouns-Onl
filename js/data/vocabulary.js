/* ============================================================
   VOCABULARY + AUDIO DATA  (Definition + Example)
   ============================================================
   Topic: CAM 19 - The global importance of wetlands (Paragraph C - Nouns)

   Mỗi danh từ gồm 2 audio:
   - audio        → định nghĩa (KHÔNG chứa từ target)
   - exampleAudio → câu ví dụ (CÓ chứa danh từ target — dùng làm hint)

   Flow: HS nghe definition → đoán noun. Nếu khó → nghe example
         (trong example có chứa target noun → khả năng cao đoán đúng).
*/

const AUDIO_BASE_PATH = 'audio/';

const VOCABULARY = [
  {
    word: 'purpose',
    phonetic: '/ˈpɜːpəs/',
    audio: 'the reason why you do something (why you do it).mp3',
    definition: 'the reason why you do something',
    exampleAudio: 'His purpose is to study, not scroll all day.mp3',
    example: 'His purpose is to study, not scroll all day.'
  },
  {
    word: 'key tools',
    phonetic: '/kiː tuːlz/',
    audio: 'important things you use to do a job (like a pen, computer).mp3',
    definition: 'important things you use to do a job',
    exampleAudio: 'His key tools are a phone and a notebook.mp3',
    example: 'His key tools are a phone and a notebook.'
  },
  {
    word: 'climate change',
    phonetic: '/ˈklaɪmət tʃeɪndʒ/',
    audio: 'long-term changes in weather.mp3',
    definition: 'long-term changes in weather',
    exampleAudio: 'Climate change makes summers too hot now.mp3',
    example: 'Climate change makes summers too hot now.'
  },
  {
    word: 'the planet',
    phonetic: '/ðə ˈplænɪt/',
    audio: 'the Earth, the place where we live.mp3',
    definition: 'the Earth, the place where we live',
    exampleAudio: 'The planet is tired of your trash.mp3',
    example: 'The planet is tired of your trash.'
  },
  {
    word: 'coastal areas',
    phonetic: '/ˈkəʊstəl ˈeəriəz/',
    audio: 'places near the sea.mp3',
    definition: 'places near the sea',
    exampleAudio: 'Coastal areas have many beaches.mp3',
    example: 'Coastal areas have many beaches.'
  },
  {
    word: 'sea-level rise',
    phonetic: '/ˈsiː ˌlevəl raɪz/',
    audio: 'when the ocean gets higher and covers more land.mp3',
    definition: 'when the ocean gets higher and covers more land',
    exampleAudio: 'Sea-level rise affects many homes.mp3',
    example: 'Sea-level rise affects many homes.'
  },
  {
    word: 'extreme weather event',
    phonetic: '/ɪkˈstriːm ˈweðər ɪˌvent/',
    audio: 'very strong or unusual weather.mp3',
    definition: 'very strong or unusual weather',
    exampleAudio: 'An extreme weather event brings heavy rain.mp3',
    example: 'An extreme weather event brings heavy rain.'
  },
  {
    word: 'hurricanes',
    phonetic: '/ˈhʌrɪkeɪnz/',
    audio: 'very strong storms with fast wind and heavy rain.mp3',
    definition: 'very strong storms with fast wind and heavy rain',
    exampleAudio: 'Hurricanes hit the coast every year.mp3',
    example: 'Hurricanes hit the coast every year.'
  },
  {
    word: 'shelter',
    phonetic: '/ˈʃeltə(r)/',
    audio: 'a safe place to stay or hide (for example - a house, a roof).mp3',
    definition: 'a safe place to stay or hide',
    exampleAudio: 'The shelter keeps people safe.mp3',
    example: 'The shelter keeps people safe.'
  },
  {
    word: 'flooding',
    phonetic: '/ˈflʌdɪŋ/',
    audio: 'when too much water covers the land.mp3',
    definition: 'when too much water covers the land',
    exampleAudio: 'Flooding covers the streets after rain.mp3',
    example: 'Flooding covers the streets after rain.'
  },
  {
    word: 'storms',
    phonetic: '/stɔːmz/',
    audio: 'bad weather with rain, wind, and sometimes thunder.mp3',
    definition: 'bad weather with rain, wind, and sometimes thunder',
    exampleAudio: 'Storms bring strong wind and rain.mp3',
    example: 'Storms bring strong wind and rain.'
  },
  {
    word: 'shade',
    phonetic: '/ʃeɪd/',
    audio: 'a cool, dark place away from the sun (under a tree).mp3',
    definition: 'a cool, dark place away from the sun',
    exampleAudio: 'The shade under the tree is cool.mp3',
    example: 'The shade under the tree is cool.'
  }
];

/* ============================================================
   UTILITIES
   ============================================================ */

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Sinh 1 question: 1 từ đúng + 3 distractor khác.
 */
function generateQuestion() {
  const shuffled = shuffleArray(VOCABULARY);
  const correct = shuffled[0];
  const distractors = shuffled.slice(1, 4);
  const choices = shuffleArray([correct, ...distractors]);
  return { correct, choices };
}

/**
 * Tạo queue câu hỏi dùng HẾT tất cả từ, KHÔNG LẶP.
 */
function generateFullQuestionSet() {
  const words = shuffleArray(VOCABULARY);
  return words.map(correct => {
    const others = VOCABULARY.filter(w => w.word !== correct.word);
    const distractors = shuffleArray(others).slice(0, 3);
    const choices = shuffleArray([correct, ...distractors]);
    return { correct, choices };
  });
}

/**
 * Đường dẫn audio định nghĩa.
 */
function getAudioPath(entry) {
  return AUDIO_BASE_PATH + entry.audio;
}

/**
 * Đường dẫn audio câu ví dụ (chứa target noun).
 */
function getExampleAudioPath(entry) {
  return AUDIO_BASE_PATH + entry.exampleAudio;
}
