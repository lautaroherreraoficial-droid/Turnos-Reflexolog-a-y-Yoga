from comun import *; import time
c=con()
def q(name,t,cols,where):
    t0=time.time(); u=urls(t)
    c.execute(f"copy (select {cols} from read_parquet({u}) where {where}) to '{name}.parquet' (format parquet)")
    print(name,c.execute(f"select count(*) from '{name}.parquet'").fetchone(),round(time.time()-t0),'s',flush=True)
q('water','theme=base/type=water','id,subtype,class,names.primary as name,geometry',bb())
q('infra','theme=base/type=infrastructure','id,subtype,class,names.primary as name,surface,geometry',bb()+" and subtype in ('airport','tower','bridge')")
q('landuse','theme=base/type=land_use','id,subtype,class,names.primary as name,geometry',bb())
q('roads','theme=transportation/type=segment','id,subtype,class,names.primary as name,geometry',bb()+" and ((subtype='road' and class in ('motorway','trunk','primary','secondary','tertiary')) or subtype='rail')")
q('land','theme=base/type=land','id,subtype,class,names.primary as name,geometry',bb()+" and subtype in ('forest','wetland','island','shrub')")
