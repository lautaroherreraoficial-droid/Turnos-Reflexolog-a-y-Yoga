from comun import *; import time,sys
u=urls('theme=buildings/type=building'); AP={'SADM':(-34.6763,-58.6428),'GEZ':(-34.6803,-59.0358),'SAEZ':(-34.8222,-58.5358),'SABE':(-34.5594,-58.4155),'CHV':(-34.9639,-60.0333),'CHS':(-35.5426,-58.0521)}
c=con(); t0=time.time()
if sys.argv[1]=='altos':
    c.execute(f"copy (select height,num_floors,names.primary as name,(bbox.xmin+bbox.xmax)/2 x,(bbox.ymin+bbox.ymax)/2 y,(bbox.xmax-bbox.xmin) w,(bbox.ymax-bbox.ymin) d from read_parquet({u}) where {bb()} and (height>=45 or num_floors>=15)) to 'altos.parquet' (format parquet)")
else:
    k=sys.argv[1]; la,lo=AP[k]
    c.execute(f"copy (select '{k}' ap,class,subtype,height,num_floors,names.primary as name,geometry from read_parquet({u}) where {bb((lo-.03,la-.022,lo+.03,la+.022))}) to 'edif_{k}.parquet' (format parquet)")
print(sys.argv[1],round(time.time()-t0))
