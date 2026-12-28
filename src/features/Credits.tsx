import { useLanguage } from '../lib/i18n'
import { heritageSource } from '../lib/catalog'
import { PageHeading } from '../components/ui'

const commons = 'https://commons.wikimedia.org/wiki/File:'
const licenses = 'https://creativecommons.org/licenses/'
const files = [
  ['Palestinian hills from Ramallah (2022)','AdrianAbdulBaha','Hills_of_Palestine.jpg','CC BY-SA 4.0',licenses+'by-sa/4.0/'],
  ['Old town of Nablus (2018)','أمين','Nablus_001.jpg','CC BY-SA 4.0',licenses+'by-sa/4.0/'],
  ['City view of Bethlehem (2012)','Lux Moundi','City_view_of_Bethlehem_(8316856178).jpg','CC BY-SA 2.0',licenses+'by-sa/2.0/'],
  ['Old City of Hebron (2015)','بدارين','Old_City_of_Hebron.jpg','CC BY-SA 4.0',licenses+'by-sa/4.0/'],
  ['Tell es-Sultan, Jericho (archive)','Fullo88','Tell_es-sultan.jpg','Public domain',''],
  ['Gaza coast off Deir al-Balah (2010)','DYKT Mohigan','Coast_of_Gaza_P1110879.jpg','CC BY 2.0',licenses+'by/2.0/'],
  ['Aerial view of Jerusalem','Andrew Shiva / Wikipedia','ISR-2013-Aerial-Jerusalem-Temple_Mount_%26_Mount_of_Olives.jpg','CC BY-SA 4.0',licenses+'by-sa/4.0/'],
  ['Old City from Mount of Olives','Yoav Dothan','Dome_of_the_Rock_and_Old_City_of_Jerusalem_view_from_Mount_of_Olives.jpg','Public domain',''],
  ['Dome of the Rock','photo by fraganda','Dome_of_the_Rock_on_the_Temple_Mount.jpg','CC BY-SA 4.0',licenses+'by-sa/4.0/'],
  ['Damascus Gate','Daniel Case','Damascus_Gate,_Old_City,_Jerusalem.jpg','CC BY-SA 3.0',licenses+'by-sa/3.0/'],
  ['Church of the Holy Sepulchre','Deror avi','Facade_of_the_Holy_Sepulchre_P1190319.JPG','CC BY-SA 3.0',licenses+'by-sa/3.0/'],
  ['Old City Market','Noam Chen / Israeli Ministry of Tourism','Jerusalem_Old_City_market.jpg','CC BY-SA 2.0',licenses+'by-sa/2.0/'],
  ['Al-Aqsa Mosque facade','xiquinhosilva','Al_Aqsa_facade.jpg','CC BY 2.0',licenses+'by/2.0/'],
  ['Olive wood camel','Padres Hana','Olive_wood_camel.jpg','CC BY-SA 3.0',licenses+'by-sa/3.0/'],
]
export default function Credits() {
  const { t } = useLanguage()
  return <div className="container page stack">
    <PageHeading title={['Sources and photo credits','المصادر وحقوق الصور']}/>
    <div className="panel stack"><p>{t('Photos are resized or cropped for layout. Silent story films animate crops of the source photos and carry the same license as their source photographs.','تُغيّر أحجام الصور أو تُقص لتناسب التصميم. تحرّك أفلام الصور الصامتة أجزاء من الصور الأصلية وتحمل الترخيص نفسه.')}</p>
      <ul className="credits-list">{files.map(([name,author,file,license,url]) => <li key={file}><a href={commons+file} target="_blank" rel="noreferrer">{name}</a> · {author} · {url ? <a href={url} target="_blank" rel="noreferrer">{license}</a> : license}</li>)}</ul>
      <p><a href="https://sketchfab.com/3d-models/the-old-city-jerusalem-b95472ba76a74c7dac4b9a8d482b6055" target="_blank" rel="noreferrer">The Old City Jerusalem</a> · MiddleAsset · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a> · {t('Original project optimized textures','خامات محسّنة في المشروع الأصلي')}</p>
      <p><a href={heritageSource} target="_blank" rel="noreferrer">{t('UNESCO: Old City of Jerusalem and its Walls','اليونسكو: البلدة القديمة في القدس وأسوارها')}</a></p>
      <p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></p>
    </div>
  </div>
}
