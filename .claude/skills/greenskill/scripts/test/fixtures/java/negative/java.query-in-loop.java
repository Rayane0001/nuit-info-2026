void load(ActivityRepository activityRepository, List<Long> ids) {
    for (Activity item : activityRepository.findAllById(ids)) {
        use(item);
    }
}
