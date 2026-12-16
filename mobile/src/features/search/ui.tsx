import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Action, styles } from '@/components/Screen';
import { theme } from '@/core/theme';
export const s = StyleSheet.create({ card: {...styles.card, borderRadius:18}, heading:{fontSize:21,fontWeight:'700',color:theme.text}, body:{fontSize:15,color:theme.text,lineHeight:22}, muted:{fontSize:13,color:'#52677B'}, price:{fontSize:18,fontWeight:'700',color:theme.primary}, chips:{flexDirection:'row',flexWrap:'wrap',gap:8}, chip:{padding:12,borderRadius:20,backgroundColor:theme.surface,borderWidth:1,borderColor:'#CBD5E1'}, input:{backgroundColor:theme.surface,borderRadius:12,borderWidth:1,borderColor:'#CBD5E1',padding:13,color:theme.text,fontSize:16}, photo:{width:'100%',height:150,borderRadius:12,backgroundColor:'#DCE5EC'}, hero:{backgroundColor:theme.primary,padding:18,borderRadius:20,gap:12}, white:{color:theme.surface,fontSize:26,fontWeight:'700'} });
export function useLoad<T>(load:()=>Promise<T>, key='') {
  const [state,setState]=useState<{data?:T;error?:string;loading:boolean}>({loading:true});
  const [version,setVersion]=useState(0);
  useEffect(()=>{let active=true;setState({loading:true});load().then(data=>{if(active)setState({data,loading:false});},e=>{if(active)setState({error:e instanceof Error?e.message:'Không thể tải dữ liệu.',loading:false});});return()=>{active=false;};},[key,version]);
  return {...state,retry:()=>setVersion(v=>v+1)};
}
export function Status({loading,error,retry,empty}:{loading?:boolean;error?:string;retry:()=>void;empty?:string}) {
  if(loading)return <View style={s.card}><ActivityIndicator color={theme.primary}/><Text style={s.body}>Đang tải dữ liệu…</Text></View>;
  if(error)return <View style={s.card}><Text accessibilityRole="alert" style={s.body}>{error}</Text><Action label="Thử lại" onPress={retry}/></View>;
  return empty?<View style={s.card}><Text style={s.body}>{empty}</Text></View>:null;
}
export function Chip({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}) {return <Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={onPress} style={[s.chip,selected&&{backgroundColor:theme.primary,borderColor:theme.primary}]}><Text style={{color:selected?theme.surface:theme.text}}>{label}</Text></Pressable>;}
export function Photo({url,illustration}:{url?:string|null;illustration?:string}) {
 const [failed,setFailed]=useState(false);
 const base=process.env.EXPO_PUBLIC_API_URL?.replace(/\/api\/?$/,'');
 const uri=typeof url==='string'&&/^https?:\/\//i.test(url)?url:illustration&&base?`${base}/assets/img/courtpulse/${illustration}`:undefined;
 useEffect(()=>setFailed(false),[uri]);
 return uri&&!failed?<View><Image source={{uri}} style={s.photo} resizeMode="cover" onError={()=>setFailed(true)}/>{!url&&<Text style={s.muted}>Ảnh minh họa</Text>}</View>:<View style={[s.photo,{justifyContent:'center',alignItems:'center'}]}><Text style={s.muted}>Sportdi · Sân thể thao</Text></View>;
}
