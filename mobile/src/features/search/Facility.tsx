import { FacilityAddress } from './FacilityAddress';
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { Screen, Action } from '@/components/Screen';
import { facilities, courts, sports } from './data';
import { validId, money } from './model';
import { Photo, Status, useLoad, s } from './ui';
function Detail({id,selected}:{id:string;selected?:string}){
 const fa=useLoad(async()=>{const all=await facilities();return all.find(v=>String(v.facility_id)===id);},id);
 const co=useLoad(()=>courts(id),id), sp=useLoad(sports);
 const ordered=[...(co.data??[])].sort((a,b)=>Number(String(b.court_id)===selected)-Number(String(a.court_id)===selected));
 return <Screen title="Chi tiết cụm sân"><Status {...fa} empty={!fa.loading&&!fa.error&&!fa.data?'Không tìm thấy cụm sân đang hoạt động.':undefined}/>{fa.data&&<><View style={s.card}><Photo url={fa.data.image_url}/><Text style={s.heading}>{fa.data.facility_name}</Text><FacilityAddress facility={fa.data} />{typeof fa.data.cancel_before_minutes==='number'&&<Text style={s.muted}>Hạn hủy: trước giờ chơi {fa.data.cancel_before_minutes} phút</Text>}</View><Text style={s.heading}>Sân con</Text><Status {...co} empty={co.data?.length===0?'Chưa có sân con.':undefined}/>{ordered.map(v=><View key={v.court_id} style={s.card}><Photo url={v.image_url}/>{String(v.court_id)===selected&&<Text style={s.price}>Sân bạn vừa tìm</Text>}<Text style={s.heading}>{v.court_name}</Text><Text style={s.body}>{sp.data?.find(x=>x.sport_code===v.sport_type)?.name??v.sport_type}</Text><Text style={s.price}>Giá cơ sở: {money(v.price_per_hour)} / giờ</Text><Text style={s.muted}>{v.status==='Available'?'Đang hoạt động · cần kiểm tra giờ trống':v.status==='Maintenance'?'Đang bảo trì':'Không hoạt động'} · {v.requires_approval?'Cần duyệt':'Không yêu cầu duyệt'}</Text><Action label="Chọn sân và giờ chơi" disabled={v.status!=='Available'} onPress={()=>router.push({pathname:'/booking',params:{facilityId:id,courtId:String(v.court_id)}})}/></View>)}</>}<Action label="Quay về trang chủ" onPress={()=>router.replace('/home')}/></Screen>;
}
export default function Facility(){const p=useLocalSearchParams<{facilityId?:string;courtId?:string}>();const id=p.facilityId;if(typeof id!=='string'||! /^[1-9]\d*$/.test(id)||!validId(Number(id)))return <Screen title="Chi tiết cụm sân"><Text style={s.body}>Mã cụm sân không hợp lệ.</Text><Action label="Về trang chủ" onPress={()=>router.replace('/home')}/></Screen>;return <Detail key={id} id={id} selected={typeof p.courtId==='string'?p.courtId:undefined}/>;}
