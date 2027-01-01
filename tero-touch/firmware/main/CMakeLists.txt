file(GLOB FUENTES "fuentes/*.c")
idf_component_register(SRCS main.c ui.c calculos.c textos.c camara.c red.c consulta.c ${FUENTES} INCLUDE_DIRS ".")
