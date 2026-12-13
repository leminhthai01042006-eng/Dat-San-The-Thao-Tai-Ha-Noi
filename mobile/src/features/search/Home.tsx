import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Screen, Action } from '@/components/Screen';
import { sports, facilities } from './data';
import { Photo, Chip, Status, useLoad, s } from './ui';
export default function Home(){
 const sp=useLoad(sports), fa=useLoad(facilities);
 return <Screen title="Sportdi"><View style={s.hero}><Photo illustration="hero.jpg"/><Text style={s.white}>Tìm sân. Chơi hết mình.</Text><Text style={{color:'#FFFFFF'}}>Khám phá sân thể thao tại Hà Nội</Text><Action label="Tìm sân trống" onPress={()=>router.push('/search')}/></View>
 <Text style={s.heading}>Môn thể thao</Text><Status {...sp} empty={sp.data?.length===0?'Chưa có môn thể thao.':undefined}/><View style={s.chips}>{sp.data?.map(v=><Chip key={v.sport_code} label={v.name} selected={false} onPress={()=>router.push({pathname:'/search',params:{sport:v.sport_code}})}/>)}</View>
 <Text style={s.heading}>Khám phá cụm sân</Text><Status {...fa} empty={fa.data?.length===0?'Chưa có cụm sân hoạt động.':undefined}/>{fa.data?.map(v=><View key={v.facility_id} style={s.card}><Photo url={v.image_url}/><Text style={s.heading}>{v.facility_name}</Text><Text style={s.body}>{v.address} · {v.district}</Text><Action label="Xem cụm sân" onPress={()=>router.push({pathname:'/courts/[facilityId]',params:{facilityId:String(v.facility_id)}})}/></View>)}
 </Screen>;
}
