from comun import *; import time
c=con(); t0=time.time(); u=urls('theme=buildings/type=building')
# grilla de densidad: ~200 m
c.execute(f"""copy (select floor((bbox.xmin+60.45)/0.00218)::int gx, floor((bbox.ymin+35.80)/0.0018)::int gy, count(*) n,
 avg(height) h, max(height) hm, max(num_floors) f, sum((bbox.xmax-bbox.xmin)*(bbox.ymax-bbox.ymin)) a
 from read_parquet({u}) where {bb()} group by 1,2) to 'dens.parquet' (format parquet)""")
print(c.execute("select count(*),sum(n),max(hm),max(f) from 'dens.parquet'").fetchall(),round(time.time()-t0))
