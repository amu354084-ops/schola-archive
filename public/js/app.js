// Оғози барнома (охирин файл): ҳамаи бахшҳо аллакай бор шудаанд.
$('#mx').onclick = tryCloseModal;
$('#modal').onclick = e => { if (e.target.id === 'modal') tryCloseModal(); };
boot();
