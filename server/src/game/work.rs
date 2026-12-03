use domain::work::Action;
use spacetimedb::SpacetimeType;

/// Politician: `give` from your resume goes to the boss at chair `from`.
#[derive(SpacetimeType, Clone, Copy, Debug)]
pub struct Trade {
    pub give: u64,
    pub from: u8,
}

/// Taxi Driver: the lowest of guild `from` to the bottom of guild `to`.
#[derive(SpacetimeType, Clone, Copy, Debug)]
pub struct Route {
    pub from: u8,
    pub to: u8,
}

/// `domain::work::Action` as a reducer argument: one employee's work, with what the boss chose.
#[derive(SpacetimeType, Clone, Copy, Debug)]
pub enum Job {
    GetRichQuick,
    /// The employee of another company to take.
    Plunder(u64),
    Negotiate(Trade),
    /// The chair to rob.
    Rob(u8),
    PlantAndWater,
    Loophole,
    /// The representative to move.
    LevelUp(u64),
    Recruit,
    Demote(u64),
    Complain,
    Drive(Route),
}

impl From<Job> for Action {
    fn from(work: Job) -> Action {
        match work {
            Job::GetRichQuick => Action::GetRichQuick,
            Job::Plunder(card) => Action::Plunder { card },
            Job::Negotiate(Trade { give, from }) => Action::Negotiate { give, from },
            Job::Rob(from) => Action::Rob { from },
            Job::PlantAndWater => Action::PlantAndWater,
            Job::Loophole => Action::Loophole,
            Job::LevelUp(rep) => Action::LevelUp { rep },
            Job::Recruit => Action::Recruit,
            Job::Demote(rep) => Action::Demote { rep },
            Job::Complain => Action::Complain,
            Job::Drive(Route { from, to }) => Action::Drive { from, to },
        }
    }
}
