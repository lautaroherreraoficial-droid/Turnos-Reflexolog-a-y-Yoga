# Lectura directa de Overture Maps (S3 publico) con duckdb. Orden: extraer_1 a extraer_4 y despues hornear_mundo.py
import duckdb,glob,os,site,re,urllib.request
def con():
    c=duckdb.connect(config={'allow_unsigned_extensions':'true'})
    p=[f for s in site.getsitepackages() for f in glob.glob(s+'/duckdb_extension_httpfs/**/*.duckdb_extension',recursive=True)]
    c.execute(f"LOAD '{p[0]}'")
    px=os.environ.get('HTTPS_PROXY')
    if px: c.execute(f"SET http_proxy='{px.replace('http://','')}'")
    ca=os.environ.get('SSL_CERT_FILE')
    if ca: c.execute(f"SET ca_cert_file='{ca}'")
    c.execute("SET http_retries=8"); c.execute("SET threads=16")
    return c
R='release/2026-12-16.0/'
def urls(t):
    d=urllib.request.urlopen(f'https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&prefix={R}{t}/').read().decode()
    return ['https://overturemaps-us-west-2.s3.amazonaws.com/'+k for k in re.findall('<Key>(.*?)</Key>',d)]
BB=(-60.45,-35.80,-57.55,-34.15)
def bb(b=BB): return f"bbox.xmin<{b[2]} and bbox.xmax>{b[0]} and bbox.ymin<{b[3]} and bbox.ymax>{b[1]}"
