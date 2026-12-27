import type { Category, Community, EventItem, Local, Place, Point, Post, Story } from './types'

export const center: Point = [31.7796, 35.2326]
export const heritageSource = 'https://whc.unesco.org/en/list/148/'
export const photo = (name: string) => '/photos/' + name + '.jpg'

export const categories: Record<Category, Local> = {
  islamic: ['Islamic Heritage', 'التراث الإسلامي'], christian: ['Christian Heritage', 'التراث المسيحي'],
  history: ['History', 'التاريخ'], architecture: ['Architecture', 'العمارة'], culture: ['Culture', 'الثقافة'],
  markets: ['Markets', 'الأسواق'], food: ['Local Food', 'المأكولات المحلية'],
  photo: ['Photography', 'التصوير'], hidden: ['Hidden Gems', 'أماكن خفية'], hotel: ['Hotels', 'الفنادق'],
}

const oldCity: Local = ['Old City, Jerusalem', 'البلدة القديمة، القدس']
const site = (place: Omit<Place, 'neighborhood' | 'source'>): Place => ({ neighborhood: oldCity, source: heritageSource, ...place })

export const places: Place[] = [
  site({ id: 'gate', name: ['Damascus Gate', 'باب العامود'], intro: ['Step through the landmark northern entrance to the Old City and into its busy market lanes.', 'اعبر المدخل الشمالي الشهير للبلدة القديمة إلى أزقة أسواقها النابضة بالحياة.'], significance: ['Known in Arabic as Bab al-Amud, the gate is a meeting point where the life of the surrounding neighborhoods converges.', 'يُعرف الباب باسم باب العامود، وهو ملتقى يجمع سكان الأحياء المحيطة وزوار المدينة.'], categories: ['history','architecture','photo'], point: [31.78174,35.23023], photo: photo('gate'), minutes: 20, cost: 0, access: 'uneven', family: true, rest: true }),
  site({ id: 'dome', name: ['Dome of the Rock', 'قبة الصخرة'], intro: ['The golden dome and richly patterned exterior form one of Jerusalem’s best-known silhouettes.', 'تشكّل القبة الذهبية والزخارف الخارجية أحد أشهر معالم أفق القدس.'], significance: ['The late seventh-century shrine is a landmark of Umayyad architecture. Its geometric and floral decoration is noted by UNESCO.', 'يعود هذا المعلم الأموي إلى أواخر القرن السابع، وتشير اليونسكو إلى زخارفه الهندسية والنباتية.'], categories: ['islamic','architecture','photo'], point: [31.77804,35.23536], photo: photo('dome'), minutes: 35, cost: null, access: 'unknown', family: true, rest: false }),
  site({ id: 'church', name: ['Church of the Holy Sepulchre', 'كنيسة القيامة'], intro: ['A stone courtyard leads to a church at the heart of Christian pilgrimage.', 'يقود فناء حجري إلى كنيسة تقع في قلب الحج المسيحي.'], significance: ['Christian tradition associates this site with the crucifixion, burial and resurrection of Jesus. Several Christian communities share custody of the church.', 'يرتبط الموقع في التقليد المسيحي بصلب المسيح ودفنه وقيامته، وتتشارك طوائف مسيحية عدة رعاية الكنيسة.'], categories: ['christian','history','architecture'], point: [31.77845,35.22962], photo: photo('church'), minutes: 40, cost: 0, access: 'uneven', family: true, rest: false }),
  site({ id: 'aqsa', name: ['Al-Aqsa Mosque', 'المسجد الأقصى'], intro: ['Discover the southern prayer hall of the historic Al-Aqsa compound.', 'تعرّف إلى المصلى القبلي في الجهة الجنوبية من الحرم القدسي.'], significance: ['The compound is a sacred place of worship with a central place in Muslim religious life. Access arrangements can change.', 'يمثّل الحرم مكاناً مقدساً للعبادة في الحياة الدينية الإسلامية، وقد تتغير ترتيبات الدخول.'], categories: ['islamic','history','architecture'], point: [31.77615,35.23578], photo: photo('aqsa'), minutes: 35, cost: null, access: 'unknown', family: true, rest: false }),
  site({ id: 'via', name: ['Via Dolorosa', 'طريق الآلام'], intro: ['Follow the lanes traditionally associated with Jesus’s journey to the crucifixion.', 'تتبّع الأزقة التي ترتبط تقليدياً بمسيرة المسيح نحو الصلب.'], significance: ['Pilgrims pause at stations through the Old City, with the final stations inside the Church of the Holy Sepulchre.', 'يتوقف الحجاج عند محطات موزعة في البلدة القديمة، وتقع المحطات الأخيرة داخل كنيسة القيامة.'], categories: ['christian','history','culture'], point: [31.78002,35.23325], photo: photo('market'), minutes: 30, cost: 0, access: 'uneven', family: true, rest: false }),
  site({ id: 'market', name: ['Old City Souks', 'أسواق البلدة القديمة'], intro: ['Follow the scent of spices through stone lanes lined with shops, textiles and handicrafts.', 'اتبع عبق التوابل في الأزقة الحجرية التي تصطف فيها متاجر الأقمشة والحرف.'], significance: ['These markets are working commercial streets where Palestinian families shop, trade and pass on craft traditions.', 'هذه الأسواق شوارع تجارية حيّة تتسوّق فيها العائلات الفلسطينية وتمارس التجارة وتنقل تقاليد الحرف.'], categories: ['markets','culture','hidden'], point: [31.77907,35.23063], photo: photo('market'), minutes: 30, cost: 0, access: 'uneven', family: true, rest: true }),
  site({ id: 'lookout', name: ['Mount of Olives Viewpoint', 'إطلالة جبل الزيتون'], intro: ['Look out across the Old City walls from the ridge to the east.', 'تأمّل أسوار البلدة القديمة من التلة الواقعة شرق المدينة.'], significance: ['The ridge offers an overview of how Jerusalem’s houses of worship, neighborhoods and city walls relate to one another.', 'توفر التلة مشهداً يوضح العلاقة بين دور العبادة والأحياء وأسوار القدس.'], categories: ['photo','hidden','history'], point: [31.77782,35.24246], photo: photo('outlook'), minutes: 25, cost: 0, access: 'uneven', family: true, rest: true }),
  { id: 'hummus', name: ['Old City Hummus Lunch', 'غداء الحمص في البلدة القديمة'], intro: ['A demonstration lunch stop for hummus, warm bread and pickles.', 'محطة غداء تجريبية للحمص والخبز الدافئ والمخلّلات.'], significance: ['A midday pause for a shared Palestinian table. The demo price is an estimate per person.', 'استراحة منتصف النهار على مائدة فلسطينية، والسعر التجريبي تقديري للفرد.'], categories: ['food','culture'], neighborhood: oldCity, point: [31.7789,35.23051], photo: photo('market'), minutes: 30, cost: 35, access: 'step-free', family: true, rest: true },
  { id: 'cafe', name: ['Palestinian Coffee Break', 'استراحة قهوة فلسطينية'], intro: ['A demonstration stop for cardamom coffee and something sweet.', 'محطة تجريبية للقهوة بالهيل والحلويات.'], significance: ['Coffee is a gesture of hospitality in many Palestinian homes.', 'القهوة رمز للضيافة في كثير من البيوت الفلسطينية.'], categories: ['food','hidden'], neighborhood: oldCity, point: [31.78061,35.23124], photo: photo('market'), minutes: 15, cost: 18, access: 'step-free', family: true, rest: true },
  { id: 'stay', name: ['Old City Guesthouse', 'دار ضيافة البلدة القديمة'], intro: ['An illustrative guesthouse option close to the Old City.', 'خيار تعليمي لدار ضيافة بالقرب من البلدة القديمة.'], significance: ['Sample accommodation for planning. Availability and nightly rates are unverified.', 'مكان إقامة تجريبي للتخطيط، لم تُتحقق الأسعار أو التوافر.'], categories: ['hotel'], neighborhood: oldCity, point: [31.78207,35.23115], photo: photo('outlook'), minutes: 20, cost: 310, access: 'unknown', family: true, rest: true },
]

export const curated = [
  { id:'first', title:['First Steps in the Old City','الخطوات الأولى في البلدة القديمة'] as Local, description:['Walls, winding lanes and two of the city’s most storied landmarks.','الأسوار والأزقة المتعرجة ومعلمان من أشهر معالم المدينة.'] as Local, stops:['gate','via','church','market'], theme:'history' as const, image:photo('gate') },
  { id:'sacred', title:['Sacred Jerusalem','القدس المقدسة'] as Local, description:['Explore the architecture and traditions of Jerusalem’s sacred places.','اكتشف عمارة الأماكن المقدسة في القدس وتقاليدها.'] as Local, stops:['gate','dome','aqsa'], theme:'islamic' as const, image:photo('dome') },
  { id:'market', title:['Through the Souks','بين الأسواق'] as Local, description:['Palestinian flavors and the Old City’s market lanes.','نكهات فلسطينية وأزقة أسواق البلدة القديمة.'] as Local, stops:['gate','market','hummus','cafe'], liveStops:['gate','market','abu-shukri-jerusalem'], theme:'markets' as const, image:photo('market') },
]

export function curatedStops(item:typeof curated[number], catalog:Place[], live:boolean) {
  return (live && item.liveStops ? item.liveStops : item.stops).flatMap(id => catalog.find(place => place.id === id) ?? [])
}

export const communities: Community[] = [
  { id:'artisans', name:['Old City Artisans','حرفيو البلدة القديمة'], description:['A demonstration collective of Palestinian craft makers.','مجموعة تجريبية من الحرفيين الفلسطينيين.'] },
  { id:'historians', name:['Jerusalem Heritage Circle','حلقة تراث القدس'], description:['A demonstration group focused on local history and storytelling.','مجموعة تجريبية تهتم بالتاريخ المحلي والسرد.'] },
]
export function dateOffset(days: number, from?: string) {
  const date = from ? new Date(from + 'T12:00:00') : new Date()
  date.setDate(date.getDate() + days)
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
}
export const events: EventItem[] = [
  { id:'craft', title:['Palestinian Embroidery Workshop','ورشة التطريز الفلسطيني'], description:['Learn the rhythm of traditional tatreez and the stories carried by regional patterns.','تعلّم خطوات التطريز التقليدي والقصص التي تحملها نقوشه.'], category:'craft', date:dateOffset(4), time:'14:00', placeId:'market', communityId:'artisans' },
  { id:'walls', title:['Stories Along the City Walls','حكايات على أسوار المدينة'], description:['A community walk tracing how the gates shaped life in the city.','جولة مجتمعية تتتبّع دور الأبواب في تشكيل حياة المدينة.'], category:'history', date:dateOffset(7), time:'10:00', placeId:'gate', communityId:'historians' },
  { id:'coffee', title:['Coffee and the Souk','القهوة والسوق'], description:['Explore coffee traditions and the flavors of a Palestinian market.','تعرّف إلى تقاليد القهوة ونكهات السوق الفلسطيني.'], category:'food', date:dateOffset(10), time:'11:00', placeId:'cafe', communityId:'artisans' },
]
export const stories: Story[] = [
  { id:'stones', title:['The Gate That Welcomes a City','الباب الذي يستقبل المدينة'], description:['An audio introduction to Damascus Gate and the streets it opens onto.','مقدمة صوتية عن باب العامود والشوارع التي يقود إليها.'], kind:'audio', placeId:'gate' },
  { id:'gold', title:['Under a Golden Dome','تحت القبة الذهبية'], description:['Look closely at the patterns and architecture of the Dome of the Rock.','تأمّل زخارف قبة الصخرة وعمارتها.'], kind:'short', placeId:'dome', media:'/stories/gold.mp4' },
  { id:'market-life', title:['A Morning in the Souk','صباح في السوق'], description:['Hear about the lanes and livelihoods inside the Old City.','استمع إلى حكاية الأزقة وسبل العيش في البلدة القديمة.'], kind:'audio', placeId:'market' },
  { id:'city-walls', title:['Reading the Old City Walls','قراءة في أسوار البلدة القديمة'], description:['A visual study of Jerusalem’s layered skyline and walled Old City from the Mount of Olives.','دراسة بصرية لأفق القدس وبلدتها المسوّرة من جبل الزيتون.'], kind:'documentary', placeId:'lookout', media:'/stories/walls.mp4' },
  { id:'market-lanes', title:['The Market Lanes','أزقة السوق'], description:['A close view of the shops along the Via Dolorosa and the covered lanes that connect them.','مشهد قريب للمحال على طريق الآلام والأزقة المسقوفة التي تصل بينها.'], kind:'video', placeId:'via', media:'/stories/market.mp4' },
]
export const demoPosts: Post[] = [
  { id:'demo-1', author:'Lina', owner:'demo', caption:'The Old City from the Mount of Olives.', image:photo('outlook'), date:dateOffset(-1), placeId:'lookout' },
  { id:'demo-2', author:'Omar', owner:'demo', caption:'A closer look at the stonework around the dome.', image:photo('dome'), date:dateOffset(-3), placeId:'dome' },
  { id:'demo-3', author:'Nour', owner:'demo', caption:'Walking through the souks before lunch.', image:photo('market'), date:dateOffset(-4), placeId:'market' },
]
