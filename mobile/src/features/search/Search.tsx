import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Screen, Action } from '@/components/Screen';
import { sports, facilities, search } from './data';
import { searchPath, vnDate, money, type Filters, type Result } from './model';
import { Chip, Photo, Status, useLoad, s } from './ui';
export default function Search(){
 const params=useLocalSearchParams<{sport?:string}>();
 const [f,setF]=useState<Filters>({sport:typeof params.sport==='string'?params.sport:'',district:'',price:'',start:vnDate(Date.now()+86400000)+' 08:00',end:vnDate(Date.now()+86400000)+' 09:00'});
 const sp=useLoad(sports), fa=useLoad(facilities);
 const [state,setState]=useState<{loading:boolean;error?:string;data?:Result[];summary?:string}>({loading:false});
 const busy=useRef(false);
 const change=(key:keyof Filters,value:string)=>{setF(old=>({...old,[key]:value}));};
 async function submit(){if(busy.current)return;busy.current=true;setState({loading:true});try{const path=searchPath(f);const data=await search(path);setState({loading:false,data,summary:`${f.start} → ${f.end}`});}catch(e){setState({loading:false,error:e instanceof Error?e.message:'Không thể tìm sân.'});}finally{busy.current=false;}}
 const districts=[...new Set(fa.data?.map(v=>v.district)??[])].sort((a,b)=>a.localeCompare(b,'vi'));
 return <Screen title="Tìm sân trống"><View style={s.card}><Text style={s.heading}>Bộ lọc</Text><Text style={s.body}>Môn thể thao</Text><Status {...sp}/><View style={s.chips}><Chip label="Tất cả" selected={!f.sport} onPress={()=>change('sport','')}/>{sp.data?.map(v=><Chip key={v.sport_code} label={v.name} selected={f.sport===v.sport_code} onPress={()=>change('sport',v.sport_code)}/>)}</View><Text style={s.body}>Khu vực</Text><Status {...fa}/><View style={s.chips}><Chip label="Tất cả" selected={!f.district} onPress={()=>change('district','')}/>{districts.map(v=><Chip key={v} label={v} selected={f.district===v} onPress={()=>change('district',v)}/>)}</View>
 <Text style={s.muted}>Giờ Việt Nam · YYYY-MM-DD HH:mm</Text>{(['start','end','price'] as const).map(k=><View key={k}><Text style={s.body}>{k==='start'?'Bắt đầu':k==='end'?'Kết thúc':'Giá tối đa / giờ (đ)'}</Text><TextInput accessibilityLabel={k==='start'?'Bắt đầu':k==='end'?'Kết thúc':'Giá tối đa'} style={s.input} value={f[k]} onChangeText={v=>change(k,v)} keyboardType={k==='price'?'number-pad':'default'} placeholder={k==='price'?'Không giới hạn':'YYYY-MM-DD HH:mm'} maxLength={k==='price'?10:16}/></View>)}<Action label={state.loading?'Đang tìm…':'Tìm sân'} disabled={state.loading} onPress={submit}/></View>
 <Text style={s.heading}>Kết quả {state.data?`(${state.data.length})`:''}</Text>{state.summary&&<Text style={s.muted}>Khung giờ đã tìm: {state.summary}</Text>}<Status {...state} retry={submit} empty={state.data?.length===0?'Không có sân trống phù hợp. Hãy đổi bộ lọc.':undefined}/>{state.data?.map(v=><View key={v.court_id} style={s.card}><Photo url={v.image_url}/><Text style={s.heading}>{v.court_name}</Text><Text style={s.body}>{v.facility_name} · {sp.data?.find(x=>x.sport_code===v.sport_type)?.name??v.sport_type}</Text><Text style={s.muted}>{v.address} · {v.district}</Text><Text style={s.price}>{money(v.rental_amount)} / lượt</Text><Text style={s.muted}>{v.minutes} phút · {v.requires_approval?'Cần chủ sân duyệt':'Không yêu cầu duyệt'}</Text><Action label="Xem chi tiết sân" onPress={()=>router.push({pathname:'/courts/[facilityId]',params:{facilityId:String(v.facility_id),courtId:String(v.court_id)}})}/></View>)}
 </Screen>;
}
