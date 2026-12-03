void load(ActivityRepository activityRepository, List<Long> ids) {
    for (Long id : ids) {
        use(activityRepository.findById(id));
    }
}
