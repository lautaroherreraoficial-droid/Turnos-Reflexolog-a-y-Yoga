from comun import *
c=con(); u=urls('theme=divisions/type=division')
c.execute(f"copy (select names.primary as name,subtype,population,geometry from read_parquet({u}) where {bb()} and subtype in('locality','neighborhood','macrohood','county')) to 'lugares.parquet' (format parquet)")
print(c.execute("select subtype,count(*),count(population) from 'lugares.parquet' group by 1").fetchall())
print(c.execute("select name,population from 'lugares.parquet' where subtype='locality' order by population desc nulls last limit 60").fetchall())
