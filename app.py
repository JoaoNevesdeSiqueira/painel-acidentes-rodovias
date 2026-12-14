import streamlit as st

from src.site import render

st.set_page_config(
    page_title="Rodovias federais · PRF",
    layout="wide",
    initial_sidebar_state="collapsed",
)
st.html(
    "<style>.stMainBlockContainer{padding:0!important;max-width:none}header[data-testid=stHeader]{display:none}</style>"
)
st.iframe(
    st.cache_data(show_spinner=False)(render)(),
    height="content",
    alt="Painel interativo de ocorrências nas rodovias federais",
)
